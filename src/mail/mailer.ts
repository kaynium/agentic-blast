import nodemailer from "nodemailer";
import { Resend } from "resend";
import type { EnvConfig } from "../config/load.js";
import type { Draft } from "../types.js";

export type SendResult = {
  id?: string;
  status: "sent" | "dry-run";
};

export interface Mailer {
  send(draft: Draft): Promise<SendResult>;
}

export class DryRunMailer implements Mailer {
  async send(draft: Draft): Promise<SendResult> {
    void draft;
    return { status: "dry-run" };
  }
}

export class ResendMailer implements Mailer {
  private client: Resend;
  private from: string;

  constructor(apiKey: string, from: string) {
    this.client = new Resend(apiKey);
    this.from = from;
  }

  async send(draft: Draft): Promise<SendResult> {
    const { data, error } = await this.client.emails.send({
      from: this.from,
      to: draft.to,
      subject: draft.subject,
      html: draft.html,
      text: draft.text,
    });
    if (error) throw new Error(error.message);
    return { id: data?.id, status: "sent" };
  }
}

export class SmtpMailer implements Mailer {
  private transporter: nodemailer.Transporter;
  private from: string;

  constructor(env: NonNullable<EnvConfig["smtp"]>, from: string) {
    this.from = from;
    this.transporter = nodemailer.createTransport({
      host: env.host,
      port: env.port,
      secure: env.secure,
      auth:
        env.user && env.pass
          ? { user: env.user, pass: env.pass }
          : undefined,
    });
  }

  async send(draft: Draft): Promise<SendResult> {
    const info = await this.transporter.sendMail({
      from: this.from,
      to: draft.to,
      subject: draft.subject,
      html: draft.html,
      text: draft.text,
    });
    return { id: info.messageId, status: "sent" };
  }
}

export function createMailer(env: EnvConfig, live: boolean): Mailer {
  if (!live) return new DryRunMailer();
  if (env.resendApiKey) {
    return new ResendMailer(env.resendApiKey, env.mailFrom);
  }
  if (env.smtp) {
    return new SmtpMailer(env.smtp, env.mailFrom);
  }
  throw new Error(
    "Live send requires RESEND_API_KEY or SMTP_HOST. Or omit --live for dry-run.",
  );
}

export function createRateLimiter(perMinute: number) {
  const intervalMs = Math.ceil(60_000 / Math.max(1, perMinute));
  let last = 0;
  return async function wait() {
    const now = Date.now();
    const waitFor = Math.max(0, last + intervalMs - now);
    if (waitFor > 0) {
      await new Promise((r) => setTimeout(r, waitFor));
    }
    last = Date.now();
  };
}
