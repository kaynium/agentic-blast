#!/usr/bin/env node
import { Command } from "commander";
import { readFileSync } from "node:fs";
import { loadLeads } from "../config/leads.js";
import { loadBlastConfig, loadEnv } from "../config/load.js";
import { ArtifactStore } from "../flow/artifacts.js";
import {
  listPreviewIds,
  runDraft,
  runPipeline,
  runResearch,
  runSend,
} from "../flow/pipeline.js";
import type { PipelineStep, Tone } from "../types.js";
import * as ui from "./ui.js";

const program = new Command();

program
  .name("agentic-blast")
  .description(
    "Agentic browser research → personalized email blast for AI builders",
  )
  .version("0.1.0");

function parseFrom(value: string): PipelineStep {
  if (value === "research" || value === "draft" || value === "send") {
    return value;
  }
  throw new Error(`Invalid --from value: ${value}`);
}

function parseTone(value: string): Tone {
  if (value === "builder" || value === "founder" || value === "engineer") {
    return value;
  }
  throw new Error(`Invalid --tone value: ${value}`);
}

program
  .command("research")
  .description("Visit lead URLs with Playwright and extract outreach hooks")
  .argument("<leads>", "Path to leads.yaml / .csv / .json")
  .option("--config <path>", "Path to blast.config.yaml")
  .option("--headed", "Show browser window", false)
  .option("--force", "Re-research even if cached", false)
  .action(async (leadsPath: string, opts) => {
    try {
      const leads = loadLeads(leadsPath);
      const config = await loadBlastConfig(opts.config);
      const env = loadEnv();
      const store = new ArtifactStore(config.artifactDir);
      ui.banner(config.campaign.name, false);
      ui.stepHeader(1, 1, "Research (agentic browser)");
      const r = await runResearch(leads, config, env, store, {
        headed: opts.headed,
        force: opts.force,
      });
      ui.summary({
        researched: r.researched,
        drafted: 0,
        sent: 0,
        dryRun: 0,
        skipped: r.skipped,
        failed: r.failed,
        artifactDir: store.root,
      });
      process.exitCode = r.failed > 0 ? 2 : 0;
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    }
  });

program
  .command("draft")
  .description("Compose personalized emails from research artifacts")
  .argument("<leads>", "Path to leads file")
  .option("--config <path>", "Path to blast.config.yaml")
  .option("--tone <tone>", "builder | founder | engineer")
  .option("--force", "Overwrite existing drafts", false)
  .action(async (leadsPath: string, opts) => {
    try {
      const leads = loadLeads(leadsPath);
      const config = await loadBlastConfig(opts.config);
      const env = loadEnv();
      const store = new ArtifactStore(config.artifactDir);
      ui.banner(config.campaign.name, false);
      ui.stepHeader(1, 1, "Compose (personalize)");
      const r = await runDraft(leads, config, env, store, {
        force: opts.force,
        tone: opts.tone ? parseTone(opts.tone) : undefined,
      });
      ui.summary({
        researched: 0,
        drafted: r.drafted,
        sent: 0,
        dryRun: 0,
        skipped: r.skipped,
        failed: r.failed,
        artifactDir: store.root,
      });
      process.exitCode = r.failed > 0 ? 2 : 0;
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    }
  });

program
  .command("preview")
  .description("Preview a draft in the terminal")
  .argument("[draft-id]", "Lead id (lists drafts if omitted)")
  .option("--config <path>", "Path to blast.config.yaml")
  .action(async (draftId: string | undefined, opts) => {
    try {
      const config = await loadBlastConfig(opts.config);
      const store = new ArtifactStore(config.artifactDir);
      if (!draftId) {
        const ids = listPreviewIds(config.artifactDir);
        if (!ids.length) {
          console.log("No drafts yet. Run: agentic-blast draft <leads>");
          return;
        }
        console.log("Available drafts:");
        for (const id of ids) console.log(`  - ${id}`);
        return;
      }
      const draft = store.loadDraft(draftId);
      if (!draft) {
        throw new Error(`Draft not found: ${draftId}`);
      }
      console.log(`To:      ${draft.to}`);
      console.log(`Subject: ${draft.subject}`);
      console.log(`Tone:    ${draft.tone}`);
      console.log();
      console.log(draft.text);
      console.log();
      console.log(`HTML preview: ${store.root}/previews/${draftId}.html`);
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    }
  });

program
  .command("send")
  .description("Send drafts (dry-run unless --live)")
  .argument("<leads>", "Path to leads file")
  .option("--config <path>", "Path to blast.config.yaml")
  .option("--live", "Actually send email", false)
  .option("--yes", "Skip confirmation prompt", false)
  .action(async (leadsPath: string, opts) => {
    try {
      const leads = loadLeads(leadsPath);
      const config = await loadBlastConfig(opts.config);
      const env = loadEnv();
      const store = new ArtifactStore(config.artifactDir);
      ui.banner(config.campaign.name, Boolean(opts.live));
      ui.stepHeader(1, 1, opts.live ? "Blast (LIVE)" : "Blast (dry-run)");
      const r = await runSend(leads, config, env, store, {
        live: opts.live,
        yes: opts.yes,
      });
      ui.summary({
        researched: 0,
        drafted: 0,
        sent: r.sent,
        dryRun: r.dryRun,
        skipped: r.skipped,
        failed: r.failed,
        artifactDir: store.root,
      });
      process.exitCode = r.failed > 0 ? 2 : 0;
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    }
  });

program
  .command("run")
  .description("Full pipeline: research → draft → send")
  .argument("<leads>", "Path to leads file")
  .option("--config <path>", "Path to blast.config.yaml")
  .option("--live", "Actually send email", false)
  .option("--yes", "Skip confirmation prompt", false)
  .option("--headed", "Show browser window", false)
  .option("--force", "Re-run cached steps", false)
  .option("--from <step>", "Start from research|draft|send", "research")
  .option("--tone <tone>", "builder | founder | engineer")
  .action(async (leadsPath: string, opts) => {
    try {
      const leads = loadLeads(leadsPath);
      const config = await loadBlastConfig(opts.config);
      const stats = await runPipeline(leads, config, {
        live: opts.live,
        yes: opts.yes,
        headed: opts.headed,
        force: opts.force,
        from: parseFrom(opts.from),
        tone: opts.tone ? parseTone(opts.tone) : undefined,
      });
      process.exitCode = stats.exitCode;
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    }
  });

program
  .command("doctor")
  .description("Check environment and config")
  .option("--config <path>", "Path to blast.config.yaml")
  .action(async (opts) => {
    const env = loadEnv();
    console.log("Agentic Blast doctor");
    console.log(`  OPENAI_API_KEY: ${env.openaiApiKey ? "set" : "missing (fallback templates)"}`);
    console.log(`  OPENAI_MODEL:   ${env.openaiModel}`);
    console.log(`  RESEND_API_KEY: ${env.resendApiKey ? "set" : "missing"}`);
    console.log(`  SMTP_HOST:      ${env.smtp?.host || "missing"}`);
    console.log(`  MAIL_FROM:      ${env.mailFrom}`);
    try {
      const config = await loadBlastConfig(opts.config);
      console.log(`  Config:         OK (${config.campaign.name})`);
    } catch (err) {
      console.log(
        `  Config:         ${err instanceof Error ? err.message : err}`,
      );
    }
    try {
      readFileSync(new URL("../../package.json", import.meta.url));
      console.log("  Package:        OK");
    } catch {
      console.log("  Package:        could not read package.json");
    }
  });

program.parseAsync(process.argv);
