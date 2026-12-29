import assert from "node:assert/strict";
import net from "node:net";
import { createServer, type Server } from "node:http";
import { once } from "node:events";
import { describe, it } from "node:test";
import { SmtpError, smtpSend, sendGmailMessage } from "../src/lib/integrations/gmail-smtp.ts";
import {
  interpretFonnteResponse,
  sendFonnteMessage,
} from "../src/lib/integrations/fonnte.ts";

interface SmtpMockOptions {
  password: string;
  rejectAuth?: boolean;
  announceStartTls?: boolean;
  failData?: "response" | "disconnect";
}

async function startSmtpMock(options: SmtpMockOptions) {
  const received: { from?: string; to: string[]; data?: string; commands: string[] } = {
    to: [],
    commands: [],
  };
  const server = net.createServer((socket) => {
    let buffer = "";
    let inData = false;
    let data = "";
    let authStep = 0;
    let user = "";
    socket.write("220 mock.smtp.local ESMTP\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      if (inData) {
        const end = buffer.indexOf("\r\n.\r\n");
        if (end < 0) return;
        data += buffer.slice(0, end);
        buffer = buffer.slice(end + 5);
        inData = false;
        received.data = data;
        if (options.failData === "disconnect") {
          socket.destroy();
          return;
        }
        if (options.failData === "response") {
          socket.write("554 pesan ditolak\r\n");
          return;
        }
        socket.write("250 2.0.0 OK queued <mock-msg-123>\r\n");
        return;
      }
      let index = buffer.indexOf("\r\n");
      while (index >= 0) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        received.commands.push(line);
        if (authStep === 1) {
          user = Buffer.from(line, "base64").toString("utf8");
          authStep = 2;
          socket.write("334 UGFzc3dvcmQ6\r\n");
        } else if (authStep === 2) {
          const pass = Buffer.from(line, "base64").toString("utf8");
          authStep = 0;
          if (options.rejectAuth || pass !== options.password || !user) {
            socket.write("535 5.7.8 Authentication failed\r\n");
          } else {
            socket.write("235 2.7.0 Accepted\r\n");
          }
        } else if (/^EHLO /i.test(line)) {
          socket.write("250-mock.smtp.local\r\n");
          socket.write("250-AUTH LOGIN PLAIN\r\n");
          if (options.announceStartTls) socket.write("250-STARTTLS\r\n");
          socket.write("250 8BITMIME\r\n");
        } else if (/^AUTH LOGIN$/i.test(line)) {
          authStep = 1;
          socket.write("334 VXNlcm5hbWU6\r\n");
        } else if (/^MAIL FROM:/i.test(line)) {
          received.from = line.match(/<([^>]+)>/)?.[1];
          socket.write("250 OK\r\n");
        } else if (/^RCPT TO:/i.test(line)) {
          const to = line.match(/<([^>]+)>/)?.[1];
          if (to) received.to.push(to);
          socket.write("250 OK\r\n");
        } else if (/^DATA$/i.test(line)) {
          inData = true;
          data = "";
          socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
        } else if (/^QUIT$/i.test(line)) {
          socket.end("221 Bye\r\n");
        } else {
          socket.write("500 Unknown command\r\n");
        }
        index = buffer.indexOf("\r\n");
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No port");
  return {
    port: address.port,
    received,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

describe("Gmail SMTP adapter", () => {
  it("authenticates and sends a MIME email through a mock SMTP server", async () => {
    const mock = await startSmtpMock({ password: "abcdefghijklmnop" });
    try {
      const result = await smtpSend({
        host: "127.0.0.1",
        port: mock.port,
        tlsMode: "none",
        rejectUnauthorized: false,
        user: "sender@example.com",
        pass: "abcdefghijklmnop",
        fromName: "Aurenco",
        fromAddress: "sender@example.com",
        to: "lead@example.com",
        subject: "Penawaran — Paket",
        text: "Halo,\nIni penawaran.\n.leading dot line",
        timeoutMs: 3000,
      });
      assert.equal(result.providerMessageId, "mock-msg-123");
      assert.equal(mock.received.from, "sender@example.com");
      assert.deepEqual(mock.received.to, ["lead@example.com"]);
      const raw = mock.received.data ?? "";
      assert.match(raw, /To: <lead@example\.com>/);
      assert.match(raw, /Subject: =\?UTF-8\?B\?/);
      assert.match(raw, /Content-Transfer-Encoding: base64/);
      const body = raw.split("\r\n\r\n")[1]?.replace(/\r\n/g, "") ?? "";
      const decoded = Buffer.from(body, "base64").toString("utf8");
      assert.match(decoded, /Ini penawaran\./);
      assert.match(decoded, /\.leading dot line/);
    } finally {
      await mock.close();
    }
  });

  it("verifies SMTP connection without sending email", async () => {
    const mock = await startSmtpMock({ password: "abcdefghijklmnop" });
    try {
      await smtpSend({
        host: "127.0.0.1",
        port: mock.port,
        tlsMode: "none",
        rejectUnauthorized: false,
        user: "sender@example.com",
        pass: "abcdefghijklmnop",
        fromName: "Aurenco",
        fromAddress: "sender@example.com",
        verifyOnly: true,
        timeoutMs: 3000,
      });
      assert.equal(mock.received.data, undefined);
      assert.equal(mock.received.commands.some((line) => /^MAIL FROM/i.test(line)), false);
    } finally {
      await mock.close();
    }
  });

  it("classifies auth, STARTTLS, data rejection and ambiguous disconnects", async () => {
    const badAuth = await startSmtpMock({ password: "abcdefghijklmnop", rejectAuth: true });
    try {
      await assert.rejects(
        smtpSend({
          host: "127.0.0.1",
          port: badAuth.port,
          tlsMode: "none",
          rejectUnauthorized: false,
          user: "sender@example.com",
          pass: "secret-pass-12345",
          fromName: "Aurenco",
          fromAddress: "sender@example.com",
          to: "lead@example.com",
          subject: "Test",
          text: "Test",
          timeoutMs: 3000,
        }),
        (error: unknown) => {
          assert.ok(error instanceof SmtpError);
          assert.equal(error.stage, "auth");
          assert.equal(error.message.includes("secret-pass-12345"), false);
          return true;
        }
      );
    } finally {
      await badAuth.close();
    }

    const noStartTls = await startSmtpMock({ password: "abcdefghijklmnop", announceStartTls: false });
    try {
      await assert.rejects(
        smtpSend({
          host: "127.0.0.1",
          port: noStartTls.port,
          tlsMode: "starttls",
          rejectUnauthorized: false,
          user: "sender@example.com",
          pass: "abcdefghijklmnop",
          fromName: "Aurenco",
          fromAddress: "sender@example.com",
          to: "lead@example.com",
          subject: "Test",
          text: "Test",
          timeoutMs: 3000,
        }),
        (error: unknown) => error instanceof SmtpError && error.stage === "starttls"
      );
    } finally {
      await noStartTls.close();
    }

    const rejectedData = await startSmtpMock({ password: "abcdefghijklmnop", failData: "response" });
    try {
      await assert.rejects(
        smtpSend({
          host: "127.0.0.1",
          port: rejectedData.port,
          tlsMode: "none",
          rejectUnauthorized: false,
          user: "sender@example.com",
          pass: "abcdefghijklmnop",
          fromName: "Aurenco",
          fromAddress: "sender@example.com",
          to: "lead@example.com",
          subject: "Test",
          text: "Test",
          timeoutMs: 3000,
        }),
        (error: unknown) => error instanceof SmtpError && error.stage === "data_response" && error.code === 554
      );
    } finally {
      await rejectedData.close();
    }

    const ambiguous = await startSmtpMock({ password: "abcdefghijklmnop", failData: "disconnect" });
    try {
      await assert.rejects(
        smtpSend({
          host: "127.0.0.1",
          port: ambiguous.port,
          tlsMode: "none",
          rejectUnauthorized: false,
          user: "sender@example.com",
          pass: "abcdefghijklmnop",
          fromName: "Aurenco",
          fromAddress: "sender@example.com",
          to: "lead@example.com",
          subject: "Test",
          text: "Test",
          timeoutMs: 3000,
        }),
        (error: unknown) => error instanceof SmtpError && error.stage === "data"
      );
    } finally {
      await ambiguous.close();
    }
  });

  it("requires a 16-character Gmail App Password", async () => {
    await assert.rejects(
      sendGmailMessage({
        config: { port: 465, senderName: "Aurenco", senderAddress: "sender@example.com" },
        appPassword: "not-an-app-password",
        to: "lead@example.com",
        subject: "Test",
        text: "Test",
      }),
      (error: unknown) => error instanceof SmtpError && error.stage === "credential"
    );
  });
});

describe("Fonnte adapter", () => {
  it("interprets provider responses conservatively", () => {
    assert.deepEqual(interpretFonnteResponse(200, { status: true, id: "msg-1" }), {
      kind: "accepted",
      providerMessageId: "msg-1",
    });
    const limit = interpretFonnteResponse(200, { status: false, reason: "limit exceeded" });
    assert.equal(limit.kind, "rejected");
    if (limit.kind === "rejected") assert.equal(limit.retryable, true);
    const invalid = interpretFonnteResponse(400, { status: false, reason: "invalid target" });
    assert.equal(invalid.kind, "rejected");
    if (invalid.kind === "rejected") assert.equal(invalid.retryable, false);
    assert.equal(interpretFonnteResponse(500, { status: true }).kind, "ambiguous");
    assert.equal(interpretFonnteResponse(200, {}).kind, "ambiguous");
    assert.equal(interpretFonnteResponse(200, "not object").kind, "ambiguous");
  });

  it("sends via form-encoded request and never leaks the token", async () => {
    const calls: { url: string; auth: string | null; body: string }[] = [];
    const outcome = await sendFonnteMessage({
      token: "fonnte-secret-token",
      target: "6281234567890",
      message: "Halo dari Aurpact",
      fetchImpl: (async (url: RequestInfo | URL, init?: RequestInit) => {
        calls.push({
          url: String(url),
          auth: new Headers(init?.headers).get("authorization"),
          body: String(init?.body ?? ""),
        });
        return new Response(JSON.stringify({ status: true, id: "f-1" }), { status: 200 });
      }) as typeof fetch,
    });
    assert.deepEqual(outcome, { kind: "accepted", providerMessageId: "f-1" });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].auth, "fonnte-secret-token");
    assert.match(calls[0].body, /target=6281234567890/);
    assert.match(calls[0].body, /message=Halo\+dari\+Aurpact/);

    const failed = await sendFonnteMessage({
      token: "fonnte-secret-token",
      target: "6281234567890",
      message: "Tes",
      fetchImpl: (async () => {
        throw new Error("network down with fonnte-secret-token");
      }) as typeof fetch,
    });
    assert.equal(failed.kind, "ambiguous");
    if (failed.kind === "ambiguous") {
      assert.equal(failed.error.includes("fonnte-secret-token"), false);
    }
    const badToken = await sendFonnteMessage({
      token: "bad token with space",
      target: "6281234567890",
      message: "Tes",
    });
    assert.equal(badToken.kind, "rejected");
  });

  it("handles real local HTTP mock server for send outcomes", async () => {
    let status = 200;
    let payload: Record<string, unknown> = { status: true, id: "local-id" };
    let hits = 0;
    const server: Server = createServer((req, res) => {
      hits += 1;
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(payload));
      });
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No port");
    try {
      const endpoint = `http://127.0.0.1:${address.port}/send`;
      const accepted = await sendFonnteMessage({
        token: "token-123",
        target: "6281234567890",
        message: "Halo",
        endpoint,
      });
      assert.equal(accepted.kind, "accepted");
      status = 429;
      payload = { status: false, reason: "rate limited" };
      const retryable = await sendFonnteMessage({
        token: "token-123",
        target: "6281234567890",
        message: "Halo",
        endpoint,
      });
      assert.equal(retryable.kind, "rejected");
      if (retryable.kind === "rejected") assert.equal(retryable.retryable, true);
      status = 200;
      payload = {};
      const ambiguous = await sendFonnteMessage({
        token: "token-123",
        target: "6281234567890",
        message: "Halo",
        endpoint,
      });
      assert.equal(ambiguous.kind, "ambiguous");
      assert.equal(hits, 3);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
