import type { EnvConfig } from "../config/load.js";
import { chatJson, createLlm } from "../llm.js";
import type {
  BlastConfig,
  Draft,
  Lead,
  ResearchResult,
  Tone,
} from "../types.js";

const TONE_GUIDE: Record<Tone, string> = {
  builder:
    "Peer-to-peer builder tone: concrete, curious, no corporate fluff. Short sentences.",
  founder:
    "Founder-to-founder: respectful of time, outcome-focused, warm but direct.",
  engineer:
    "Engineer-to-engineer: precise, technical hooks, zero marketing speak.",
};

function renderTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key: string) => {
    return vars[key] ?? "";
  });
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function injectUnsubscribe(html: string, url: string): string {
  if (html.includes(url) || /unsubscribe/i.test(html)) return html;
  return `${html}
<p style="margin-top:24px;font-size:12px;color:#666;">
  <a href="${url}">Unsubscribe</a>
</p>`;
}

function fallbackCompose(
  lead: Lead,
  research: ResearchResult,
  config: BlastConfig,
  tone: Tone,
): Draft {
  const hook = research.hooks[0] || research.title || lead.company || "your work";
  const vars: Record<string, string> = {
    name: lead.name,
    company: research.company || lead.company || "",
    hook,
    product: research.product || "",
    url: research.url || lead.url || "",
  };

  const subject = renderTemplate(config.campaign.subjectTemplate, vars);
  let html = renderTemplate(config.campaign.bodyTemplate, vars);
  if (!html.includes("<")) {
    html = html
      .split(/\n\n+/)
      .map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
      .join("\n");
  }
  const unsub =
    config.campaign.unsubscribeUrl || "https://example.com/unsubscribe";
  html = injectUnsubscribe(html, unsub);

  return {
    leadId: lead.id,
    to: lead.email,
    name: lead.name,
    subject,
    html,
    text: stripHtml(html),
    tone,
    createdAt: new Date().toISOString(),
  };
}

export async function composeDraft(
  lead: Lead,
  research: ResearchResult,
  config: BlastConfig,
  env: EnvConfig,
  toneOverride?: Tone,
): Promise<Draft> {
  const tone = toneOverride || config.campaign.tone;
  const client = createLlm(env);

  if (!client) {
    return fallbackCompose(lead, research, config, tone);
  }

  try {
    const data = await chatJson<{ subject: string; html: string; text?: string }>(
      client,
      env.openaiModel,
      `You write personalized outreach emails for AI developers.
Tone: ${TONE_GUIDE[tone]}
Return JSON: { subject, html, text }.
Rules:
- 80-140 words
- One clear CTA
- Reference at least one research hook naturally
- HTML with simple <p> tags only
- Include an unsubscribe link using the provided URL
- Do not invent fake mutual connections`,
      JSON.stringify({
        lead: {
          name: lead.name,
          email: lead.email,
          company: lead.company,
          notes: lead.notes,
        },
        research: {
          title: research.title,
          company: research.company,
          product: research.product,
          hooks: research.hooks,
          painPoints: research.painPoints,
          url: research.url,
        },
        subjectTemplate: config.campaign.subjectTemplate,
        bodyTemplate: config.campaign.bodyTemplate,
        unsubscribeUrl: config.campaign.unsubscribeUrl,
      }),
    );

    const unsub =
      config.campaign.unsubscribeUrl || "https://example.com/unsubscribe";
    const html = injectUnsubscribe(data.html, unsub);

    return {
      leadId: lead.id,
      to: lead.email,
      name: lead.name,
      subject: data.subject,
      html,
      text: data.text || stripHtml(html),
      tone,
      createdAt: new Date().toISOString(),
    };
  } catch {
    return fallbackCompose(lead, research, config, tone);
  }
}
