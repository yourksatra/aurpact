import type { ZodType } from "zod";

export async function structuredReply<T>(instruction: string, input: unknown, schema: ZodType<T>): Promise<T | null> {
  const key = process.env.LLM_API_KEY;
  if (!key) return null;
  const base = process.env.LLM_BASE_URL || "https://api.openai.com/v1";
  try {
    const response = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: { authorization: "Bearer " + key, "content-type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        model: process.env.LLM_MODEL || "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: instruction }, { role: "user", content: JSON.stringify(input) }],
      }),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const parsed = schema.safeParse(JSON.parse(payload.choices[0].message.content));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
