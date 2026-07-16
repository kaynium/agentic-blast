import { config as loadDotenv } from "dotenv";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parse as parseYaml } from "yaml";
import { BlastConfigSchema, type BlastConfig } from "../types.js";

loadDotenv();

export type EnvConfig = {
  openaiApiKey?: string;
  openaiBaseUrl: string;
  openaiModel: string;
  resendApiKey?: string;
  mailFrom: string;
  smtp?: {
    host: string;
    port: number;
    user?: string;
    pass?: string;
    secure: boolean;
  };
  unsubscribeUrl: string;
  rateLimitPerMinute: number;
};

export function loadEnv(): EnvConfig {
  const smtpHost = process.env.SMTP_HOST;
  return {
    openaiApiKey: process.env.OPENAI_API_KEY || undefined,
    openaiBaseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    openaiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
    resendApiKey: process.env.RESEND_API_KEY || undefined,
    mailFrom:
      process.env.MAIL_FROM || "Agentic Blast <onboarding@resend.dev>",
    smtp: smtpHost
      ? {
          host: smtpHost,
          port: Number(process.env.SMTP_PORT || 587),
          user: process.env.SMTP_USER || undefined,
          pass: process.env.SMTP_PASS || undefined,
          secure: process.env.SMTP_SECURE === "true",
        }
      : undefined,
    unsubscribeUrl:
      process.env.BLAST_UNSUBSCRIBE_URL ||
      "https://example.com/unsubscribe",
    rateLimitPerMinute: Number(process.env.BLAST_RATE_LIMIT || 30),
  };
}

export async function loadBlastConfig(
  configPath?: string,
): Promise<BlastConfig> {
  const candidates = configPath
    ? [resolve(configPath)]
    : [
        resolve("blast.config.ts"),
        resolve("blast.config.js"),
        resolve("blast.config.mjs"),
        resolve("blast.config.yaml"),
        resolve("blast.config.yml"),
        resolve("examples/ai-builders/blast.config.yaml"),
      ];

  const found = candidates.find((p) => existsSync(p));
  if (!found) {
    throw new Error(
      "No blast config found. Create blast.config.yaml or pass --config.",
    );
  }

  let raw: unknown;
  if (found.endsWith(".yaml") || found.endsWith(".yml")) {
    raw = parseYaml(readFileSync(found, "utf8"));
  } else {
    const mod = await import(pathToFileURL(found).href);
    raw = mod.default ?? mod.config ?? mod;
  }

  const env = loadEnv();
  const parsed = BlastConfigSchema.parse(raw);

  return {
    ...parsed,
    rateLimitPerMinute: env.rateLimitPerMinute || parsed.rateLimitPerMinute,
    campaign: {
      ...parsed.campaign,
      unsubscribeUrl:
        parsed.campaign.unsubscribeUrl || env.unsubscribeUrl,
    },
  };
}
