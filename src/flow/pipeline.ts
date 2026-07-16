import { readdirSync } from "node:fs";
import { join } from "node:path";
import { researchLead } from "../browser/research.js";
import { composeDraft } from "../compose/draft.js";
import { loadEnv, type EnvConfig } from "../config/load.js";
import { ArtifactStore } from "./artifacts.js";
import {
  createMailer,
  createRateLimiter,
} from "../mail/mailer.js";
import type {
  BlastConfig,
  Lead,
  PipelineStep,
  Tone,
} from "../types.js";
import * as ui from "../cli/ui.js";

export type RunOptions = {
  live?: boolean;
  yes?: boolean;
  headed?: boolean;
  force?: boolean;
  tone?: Tone;
  from?: PipelineStep;
  configPath?: string;
};

export type RunStats = {
  researched: number;
  drafted: number;
  sent: number;
  dryRun: number;
  skipped: number;
  failed: number;
  artifactDir: string;
  exitCode: number;
};

const STEP_ORDER: PipelineStep[] = ["research", "draft", "send"];

function shouldRun(step: PipelineStep, from: PipelineStep): boolean {
  return STEP_ORDER.indexOf(step) >= STEP_ORDER.indexOf(from);
}

export async function runResearch(
  leads: Lead[],
  config: BlastConfig,
  env: EnvConfig,
  store: ArtifactStore,
  options: RunOptions,
): Promise<{ researched: number; skipped: number; failed: number }> {
  let researched = 0;
  let skipped = 0;
  let failed = 0;

  for (const lead of leads) {
    if (store.hasResearch(lead.id) && !options.force) {
      ui.leadSkip(lead.id, "already researched (use --force)");
      skipped++;
      continue;
    }
    try {
      const result = await researchLead(lead, config, env, {
        headed: options.headed,
        force: options.force,
      });
      store.saveResearch(result);
      ui.leadOk(
        lead.id,
        `researched (${result.hooks.length} hooks, ${result.source})`,
      );
      researched++;
    } catch (err) {
      ui.leadFail(lead.id, err instanceof Error ? err.message : String(err));
      failed++;
    }
  }

  return { researched, skipped, failed };
}

export async function runDraft(
  leads: Lead[],
  config: BlastConfig,
  env: EnvConfig,
  store: ArtifactStore,
  options: RunOptions,
): Promise<{ drafted: number; skipped: number; failed: number }> {
  let drafted = 0;
  let skipped = 0;
  let failed = 0;

  for (const lead of leads) {
    if (store.hasDraft(lead.id) && !options.force) {
      ui.leadSkip(lead.id, "draft exists (use --force)");
      skipped++;
      continue;
    }
    const research = store.loadResearch(lead.id);
    if (!research) {
      ui.leadFail(lead.id, "missing research — run research first");
      failed++;
      continue;
    }
    try {
      const draft = await composeDraft(
        lead,
        research,
        config,
        env,
        options.tone,
      );
      store.saveDraft(draft);
      ui.leadOk(lead.id, `drafted “${draft.subject}”`);
      drafted++;
    } catch (err) {
      ui.leadFail(lead.id, err instanceof Error ? err.message : String(err));
      failed++;
    }
  }

  return { drafted, skipped, failed };
}

export async function runSend(
  leads: Lead[],
  config: BlastConfig,
  env: EnvConfig,
  store: ArtifactStore,
  options: RunOptions,
): Promise<{ sent: number; dryRun: number; skipped: number; failed: number }> {
  let sent = 0;
  let dryRun = 0;
  let skipped = 0;
  let failed = 0;

  const live = Boolean(options.live);
  if (live) {
    const ok = await ui.confirm(
      `Send ${leads.length} email(s) for LIVE?`,
      Boolean(options.yes),
    );
    if (!ok) {
      console.log("  Send cancelled.");
      return { sent: 0, dryRun: 0, skipped: leads.length, failed: 0 };
    }
  }

  const mailer = createMailer(env, live);
  const wait = createRateLimiter(config.rateLimitPerMinute);

  for (const lead of leads) {
    const draft = store.loadDraft(lead.id);
    if (!draft) {
      ui.leadFail(lead.id, "missing draft — run draft first");
      failed++;
      continue;
    }
    try {
      await wait();
      const result = await mailer.send(draft);
      store.appendSend({
        leadId: lead.id,
        to: draft.to,
        subject: draft.subject,
        status: result.status,
        providerId: result.id,
        at: new Date().toISOString(),
      });
      if (result.status === "sent") {
        ui.leadOk(lead.id, `sent → ${draft.to}`);
        sent++;
      } else {
        ui.leadOk(lead.id, `dry-run → ${draft.to} (“${draft.subject}”)`);
        dryRun++;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      store.appendSend({
        leadId: lead.id,
        to: draft.to,
        subject: draft.subject,
        status: "failed",
        error: message,
        at: new Date().toISOString(),
      });
      ui.leadFail(lead.id, message);
      failed++;
    }
  }

  return { sent, dryRun, skipped, failed };
}

export async function runPipeline(
  leads: Lead[],
  config: BlastConfig,
  options: RunOptions = {},
): Promise<RunStats> {
  const env = loadEnv();
  const store = new ArtifactStore(config.artifactDir);
  const from = options.from || "research";
  const live = Boolean(options.live);

  ui.banner(config.campaign.name, live);

  const stats: RunStats = {
    researched: 0,
    drafted: 0,
    sent: 0,
    dryRun: 0,
    skipped: 0,
    failed: 0,
    artifactDir: store.root,
    exitCode: 0,
  };

  let step = 1;
  const total =
    (shouldRun("research", from) ? 1 : 0) +
    (shouldRun("draft", from) ? 1 : 0) +
    (shouldRun("send", from) ? 1 : 0);

  if (shouldRun("research", from)) {
    ui.stepHeader(step++, total, "Research (agentic browser)");
    const r = await runResearch(leads, config, env, store, options);
    stats.researched += r.researched;
    stats.skipped += r.skipped;
    stats.failed += r.failed;
    console.log();
  }

  if (shouldRun("draft", from)) {
    ui.stepHeader(step++, total, "Compose (personalize)");
    const r = await runDraft(leads, config, env, store, options);
    stats.drafted += r.drafted;
    stats.skipped += r.skipped;
    stats.failed += r.failed;
    console.log();
  }

  if (shouldRun("send", from)) {
    ui.stepHeader(step++, total, live ? "Blast (LIVE)" : "Blast (dry-run)");
    const r = await runSend(leads, config, env, store, options);
    stats.sent += r.sent;
    stats.dryRun += r.dryRun;
    stats.skipped += r.skipped;
    stats.failed += r.failed;
    console.log();
  }

  ui.summary(stats);
  if (stats.failed > 0) stats.exitCode = 2;
  return stats;
}

export function listPreviewIds(artifactDir = ".blast"): string[] {
  const dir = join(artifactDir, "drafts");
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(/\.json$/, ""));
  } catch {
    return [];
  }
}
