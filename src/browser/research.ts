import { chromium, type Browser, type Page } from "playwright";
import type { EnvConfig } from "../config/load.js";
import { chatJson, createLlm } from "../llm.js";
import type { BlastConfig, Lead, ResearchResult } from "../types.js";

export type ResearchOptions = {
  headed?: boolean;
  force?: boolean;
};

type PageExtract = {
  title: string;
  description: string;
  headings: string[];
  excerpt: string;
};

async function extractPage(page: Page, maxChars: number): Promise<PageExtract> {
  const title = await page.title();
  const description =
    (await page.locator('meta[name="description"]').first().getAttribute("content").catch(() => null)) ||
    (await page
      .locator('meta[property="og:description"]')
      .first()
      .getAttribute("content")
      .catch(() => null)) ||
    "";
  const headings = await page.locator("h1, h2, h3").allTextContents();
  const bodyText = await page.locator("body").innerText().catch(() => "");
  const excerpt = bodyText.replace(/\s+/g, " ").trim().slice(0, maxChars);
  return {
    title,
    description,
    headings: headings.map((h) => h.trim()).filter(Boolean).slice(0, 20),
    excerpt,
  };
}

function fallbackResearch(lead: Lead): ResearchResult {
  return {
    leadId: lead.id,
    url: lead.url,
    title: lead.company || lead.name,
    description: lead.notes || "",
    headings: [],
    excerpt: lead.notes || "",
    company: lead.company,
    product: undefined,
    painPoints: [],
    hooks: [
      lead.company
        ? `Building at ${lead.company}`
        : `Reaching out to ${lead.name}`,
      lead.notes || "Interested in agentic AI tooling",
    ].filter(Boolean),
    researchedAt: new Date().toISOString(),
    source: "fallback",
  };
}

async function enrichWithLlm(
  env: EnvConfig,
  lead: Lead,
  page: PageExtract,
): Promise<Partial<ResearchResult>> {
  const client = createLlm(env);
  if (!client) {
    return {
      company: lead.company,
      hooks: [
        page.title && `Saw “${page.title}”`,
        page.description?.slice(0, 120),
        page.headings[0],
      ].filter(Boolean) as string[],
      painPoints: [],
      product: undefined,
    };
  }

  try {
    const data = await chatJson<{
      company?: string;
      product?: string;
      painPoints?: string[];
      hooks?: string[];
    }>(
      client,
      env.openaiModel,
      `You extract outreach research for B2B email to AI developers.
Return JSON: { company, product, painPoints: string[], hooks: string[] }.
hooks = 2-4 short personalization angles. Be concrete, no fluff.`,
      JSON.stringify({
        lead: {
          name: lead.name,
          company: lead.company,
          notes: lead.notes,
          url: lead.url,
        },
        page,
      }),
    );
    return {
      company: data.company || lead.company,
      product: data.product,
      painPoints: data.painPoints ?? [],
      hooks: data.hooks ?? [],
    };
  } catch {
    return {
      company: lead.company,
      hooks: [page.title, page.description?.slice(0, 100)].filter(
        Boolean,
      ) as string[],
    };
  }
}

export async function researchLead(
  lead: Lead,
  config: BlastConfig,
  env: EnvConfig,
  options: ResearchOptions = {},
): Promise<ResearchResult> {
  if (!lead.url) {
    return fallbackResearch(lead);
  }

  let browser: Browser | null = null;
  try {
    browser = await chromium.launch({ headless: !options.headed });
    const page = await browser.newPage();
    page.setDefaultTimeout(config.research.timeoutMs);
    await page.goto(lead.url, { waitUntil: "domcontentloaded" });
    const extracted = await extractPage(page, config.research.maxChars);
    const enriched = await enrichWithLlm(env, lead, extracted);

    return {
      leadId: lead.id,
      url: lead.url,
      title: extracted.title,
      description: extracted.description,
      headings: extracted.headings,
      excerpt: extracted.excerpt,
      company: enriched.company || lead.company,
      product: enriched.product,
      painPoints: enriched.painPoints ?? [],
      hooks: enriched.hooks ?? [],
      researchedAt: new Date().toISOString(),
      source: "browser",
    };
  } catch {
    return fallbackResearch(lead);
  } finally {
    await browser?.close();
  }
}
