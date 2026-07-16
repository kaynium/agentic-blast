import OpenAI from "openai";
import type { EnvConfig } from "./config/load.js";

export function createLlm(env: EnvConfig): OpenAI | null {
  if (!env.openaiApiKey) return null;
  return new OpenAI({
    apiKey: env.openaiApiKey,
    baseURL: env.openaiBaseUrl,
  });
}

export async function chatJson<T>(
  client: OpenAI,
  model: string,
  system: string,
  user: string,
): Promise<T> {
  const res = await client.chat.completions.create({
    model,
    temperature: 0.4,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const content = res.choices[0]?.message?.content;
  if (!content) throw new Error("LLM returned empty response");
  return JSON.parse(content) as T;
}

export async function chatText(
  client: OpenAI,
  model: string,
  system: string,
  user: string,
): Promise<string> {
  const res = await client.chat.completions.create({
    model,
    temperature: 0.6,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const content = res.choices[0]?.message?.content;
  if (!content) throw new Error("LLM returned empty response");
  return content.trim();
}
