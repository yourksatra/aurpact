import net from "node:net";
import tls from "node:tls";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { sanitizeError } from "../logging/logger.ts";
import type { GmailPublicConfig } from "./config.ts";

const SMTP_HOST = "smtp.gmail.com";

export class SmtpError extends Error {
  readonly stage: string;
  readonly code?: number;

  constructor(stage: string, message: string, code?: number) {
    super(message);
    this.name = "SmtpError";
    this.stage = stage;
    this.code = code;
  }
}

interface SmtpResponse {
  code: number;
  lines: string[];
}

type AnySocket = net.Socket | tls.TLSSocket;

class SmtpReader {
  private socket: AnySocket;
  private buffer = "";
  private pending: string[] = [];
  private pendingCode = 0;
  private responses: SmtpResponse[] = [];
  private waiters: Array<{
    resolve: (response: SmtpResponse) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];
  private failure: Error | null = null;

  private onData = (chunk: Buffer) => {
    this.buffer += chunk.toString("utf8");
    let index = this.buffer.indexOf("\n");
    while (index >= 0) {
      const line = this.buffer.slice(0, index).replace(/\r$/, "");
      this.buffer = this.buffer.slice(index + 1);
      this.handleLine(line);
      index = this.buffer.indexOf("\n");
    }
  };

  private onError = (error: Error) => this.fail(new SmtpError("connection", sanitizeError(error)));
  private onClose = () => this.fail(new SmtpError("connection", "Koneksi SMTP ditutup oleh server."));

  constructor(socket: AnySocket) {
    this.socket = socket;
    socket.on("data", this.onData);
    socket.on("error", this.onError);
    socket.on("close", this.onClose);
  }

  detach() {
    this.socket.removeListener("data", this.onData);
    this.socket.removeListener("error", this.onError);
    this.socket.removeListener("close", this.onClose);
    for (const waiter of this.waiters.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.reject(new SmtpError("connection", "Koneksi SMTP dialihkan."));
    }
  }

  private fail(error: Error) {
    if (this.failure) return;
    this.failure = error;
    for (const waiter of this.waiters.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.reject(error);
    }
  }

  private finish(code: number, lines: string[]) {
    const response = { code, lines };
    const waiter = this.waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(response);
    } else {
      this.responses.push(response);
    }
  }

  private handleLine(line: string) {
    const match = /^(\d{3})([ -])(.*)$/.exec(line);
    if (!match) {
      this.fail(new SmtpError("protocol", "Respons SMTP tidak dapat dibaca."));
      return;
    }
    const code = Number(match[1]);
    this.pending.push(match[3]);
    this.pendingCode = code;
    if (match[2] === " ") {
      const lines = this.pending.splice(0);
      const finalCode = this.pendingCode;
      this.pendingCode = 0;
      this.finish(finalCode, lines);
    }
  }

  read(timeoutMs: number): Promise<SmtpResponse> {
    if (this.failure) return Promise.reject(this.failure);
    const queued = this.responses.shift();
    if (queued) return Promise.resolve(queued);
    return new Promise((resolve, reject) => {
      const waiter = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index >= 0) this.waiters.splice(index, 1);
          reject(new SmtpError("timeout", "Waktu tunggu respons SMTP habis."));
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }
}

function sanitizeHeader(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeWord(value: string) {
  const clean = sanitizeHeader(value);
  if (/^[\x20-\x7E]*$/.test(clean) && !/[=<>]/.test(clean)) return clean;
  return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
}

function formatAddress(name: string, address: string) {
  const cleanAddress = address.trim();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleanAddress)) {
    throw new SmtpError("format", "Alamat email pengirim atau penerima tidak valid.");
  }
  const cleanName = sanitizeHeader(name);
  if (!cleanName) return `<${cleanAddress}>`;
  const asciiName = /^[\x20-\x7E]*$/.test(cleanName) && !/[()<>@,;:\\".[\]]/.test(cleanName)
    ? cleanName
    : encodeWord(cleanName);
  return `"${asciiName.replace(/"/g, '\\"')}" <${cleanAddress}>`;
}

function buildMessage(input: {
  fromName: string;
  fromAddress: string;
  to: string;
  subject: string;
  text: string;
}) {
  const normalized = input.text.replace(/\r?\n/g, "\r\n");
  const body = Buffer.from(normalized, "utf8").toString("base64");
  const wrapped = body.match(/.{1,76}/g)?.join("\r\n") ?? "";
  const domain = input.fromAddress.trim().split("@")[1] ?? "aurpact.local";
  const headers = [
    `Date: ${new Date().toUTCString()}`,
    `From: ${formatAddress(input.fromName, input.fromAddress)}`,
    `To: ${formatAddress("", input.to)}`,
    `Subject: ${encodeWord(input.subject)}`,
    `Message-ID: <${randomUUID()}@${domain}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
  ];
  return `${headers.join("\r\n")}\r\n\r\n${wrapped}`;
}

function assertResponse(response: SmtpResponse, expected: number[], stage: string) {
  if (expected.includes(response.code)) return;
  const detail = response.lines.join(" ").slice(0, 220);
  throw new SmtpError(stage, `SMTP ${stage} gagal (${response.code}): ${detail}`, response.code);
}

async function sendRawLine(socket: AnySocket, line: string, timeoutMs: number) {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new SmtpError("timeout", "Waktu tunggu kirim SMTP habis.")),
      timeoutMs
    );
    socket.write(line + "\r\n", (error?: Error | null) => {
      clearTimeout(timer);
      if (error) reject(new SmtpError("connection", sanitizeError(error)));
      else resolve();
    });
  });
}

export interface SmtpSendInput {
  host?: string;
  port: number;
  user: string;
  pass: string;
  fromName: string;
  fromAddress: string;
  to?: string;
  subject?: string;
  text?: string;
  timeoutMs?: number;
  /** Test-only overrides. Production always verifies TLS certificates. */
  rejectUnauthorized?: boolean;
  /** Test-only: "none" skips STARTTLS on non-465 ports. */
  tlsMode?: "implicit" | "starttls" | "none";
  verifyOnly?: boolean;
}

export interface SmtpSendResult {
  providerMessageId: string;
  sentAt: string;
}

export async function smtpSend(input: SmtpSendInput): Promise<SmtpSendResult> {
  const host = input.host ?? SMTP_HOST;
  const timeoutMs = input.timeoutMs ?? 15_000;
  const useImplicitTls = input.tlsMode ? input.tlsMode === "implicit" : input.port === 465;
  const useStartTls = input.tlsMode ? input.tlsMode === "starttls" : input.port === 587;
  const rejectUnauthorized = input.rejectUnauthorized ?? true;

  let socket: AnySocket;
  if (useImplicitTls) {
    socket = tls.connect({
      host,
      port: input.port,
      servername: net.isIP(host) ? undefined : host,
      rejectUnauthorized,
    });
    socket.on("error", () => {});
    socket.setTimeout(timeoutMs, () => {
      socket.destroy(new SmtpError("timeout", "Koneksi SMTP melewati batas waktu."));
    });
    await once(socket, "secureConnect");
  } else {
    socket = net.connect({ host, port: input.port });
    socket.on("error", () => {});
    socket.setTimeout(timeoutMs, () => {
      socket.destroy(new SmtpError("timeout", "Koneksi SMTP melewati batas waktu."));
    });
    await once(socket, "connect");
  }
  let reader = new SmtpReader(socket);

  const command = async (stage: string, line: string, expected: number[], responseStage = stage) => {
    await sendRawLine(socket, line, timeoutMs);
    const response = await reader.read(timeoutMs);
    assertResponse(response, expected, responseStage);
    return response;
  };

  try {
    assertResponse(await reader.read(timeoutMs), [220], "greeting");
    const heloName = "aurpact.local";
    let ehlo = await command("ehlo", `EHLO ${heloName}`, [250]);

    if (useStartTls) {
      if (!ehlo.lines.some((line) => /STARTTLS/i.test(line))) {
        throw new SmtpError("starttls", "Server SMTP tidak menawarkan STARTTLS pada port 587.");
      }
      await command("starttls", "STARTTLS", [220]);
      reader.detach();
      socket.setTimeout(0);
      const secured = tls.connect({
        socket,
        servername: net.isIP(host) ? undefined : host,
        rejectUnauthorized,
      });
      secured.on("error", () => {});
      await once(secured, "secureConnect");
      secured.setTimeout(timeoutMs, () => {
        secured.destroy(new SmtpError("timeout", "Koneksi TLS SMTP melewati batas waktu."));
      });
      socket = secured;
      reader = new SmtpReader(socket);
      ehlo = await command("ehlo", `EHLO ${heloName}`, [250]);
    }

    if (!ehlo.lines.some((line) => /\bAUTH\b/i.test(line))) {
      throw new SmtpError("auth", "Server SMTP tidak menawarkan autentikasi AUTH.");
    }
    await command("auth", "AUTH LOGIN", [334]);
    await command("auth", Buffer.from(sanitizeHeader(input.user), "utf8").toString("base64"), [334]);
    // Password is sent only as base64; failure messages never include it.
    await command("auth", Buffer.from(input.pass, "utf8").toString("base64"), [235]);

    if (input.verifyOnly) {
      try {
        await command("quit", "QUIT", [221]);
      } catch {
        // Connection verification already succeeded.
      }
      return { providerMessageId: "", sentAt: new Date().toISOString() };
    }

    if (!input.to || !input.subject || input.text === undefined) {
      throw new SmtpError("format", "Penerima, subjek, dan isi email wajib diisi.");
    }
    const message = buildMessage({
      fromName: input.fromName,
      fromAddress: input.fromAddress,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });

    await command("mail_from", `MAIL FROM:<${input.fromAddress.trim()}>`, [250]);
    await command("rcpt_to", `RCPT TO:<${input.to.trim()}>`, [250, 251]);
    await command("data", "DATA", [354]);

    let accepted: SmtpResponse;
    try {
      const dotStuffed = message
        .split("\r\n")
        .map((line) => (line.startsWith(".") ? "." + line : line))
        .join("\r\n");
      await sendRawLine(socket, `${dotStuffed}\r\n.`, timeoutMs);
      accepted = await reader.read(timeoutMs);
    } catch (error) {
      if (error instanceof SmtpError) throw new SmtpError("data", error.message, error.code);
      throw new SmtpError("data", sanitizeError(error));
    }
    assertResponse(accepted, [250], "data_response");

    try {
      await command("quit", "QUIT", [221]);
    } catch {
      // Message was already accepted by the SMTP server.
    }
    const providerMessageId =
      /<([^>]+)>/.exec(accepted.lines.join(" "))?.[1] ?? `smtp_${randomUUID()}`;
    return { providerMessageId, sentAt: new Date().toISOString() };
  } catch (error) {
    if (error instanceof SmtpError) throw error;
    throw new SmtpError("smtp", sanitizeError(error));
  } finally {
    reader.detach();
    socket.end();
    socket.destroy();
  }
}

export async function verifyGmailSmtp(input: {
  config: GmailPublicConfig;
  appPassword: string;
  timeoutMs?: number;
  host?: string;
  rejectUnauthorized?: boolean;
  tlsMode?: SmtpSendInput["tlsMode"];
}) {
  if (!/^[a-zA-Z0-9]{16}$/.test(input.appPassword)) {
    throw new SmtpError("credential", "Kredensial Gmail SMTP tidak valid (butuh App Password 16 karakter).");
  }
  await smtpSend({
    host: input.host,
    port: input.config.port,
    user: input.config.senderAddress,
    pass: input.appPassword,
    fromName: input.config.senderName,
    fromAddress: input.config.senderAddress,
    timeoutMs: input.timeoutMs ?? 15_000,
    rejectUnauthorized: input.rejectUnauthorized,
    tlsMode: input.tlsMode,
    verifyOnly: true,
  });
  return { ok: true as const };
}

export async function sendGmailMessage(input: {
  config: GmailPublicConfig;
  appPassword: string;
  to: string;
  subject: string;
  text: string;
  timeoutMs?: number;
  host?: string;
  rejectUnauthorized?: boolean;
  tlsMode?: SmtpSendInput["tlsMode"];
}) {
  if (!/^[a-zA-Z0-9]{16}$/.test(input.appPassword)) {
    throw new SmtpError("credential", "Kredensial Gmail SMTP tidak valid (butuh App Password 16 karakter).");
  }
  return smtpSend({
    host: input.host,
    port: input.config.port,
    user: input.config.senderAddress,
    pass: input.appPassword,
    fromName: input.config.senderName,
    fromAddress: input.config.senderAddress,
    to: input.to,
    subject: input.subject,
    text: input.text,
    timeoutMs: input.timeoutMs,
    rejectUnauthorized: input.rejectUnauthorized,
    tlsMode: input.tlsMode,
  });
}
