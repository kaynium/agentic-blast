import chalk from "chalk";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

export function banner(campaign: string, live: boolean): void {
  const mode = live
    ? chalk.bgRed.white.bold(" LIVE ")
    : chalk.bgYellow.black.bold(" DRY-RUN ");
  console.log();
  console.log(chalk.bold.cyan("╔══════════════════════════════════════════╗"));
  console.log(
    chalk.bold.cyan("║") +
      chalk.bold.white("  Agentic Blast") +
      "  ·  agentic email flow  " +
      chalk.bold.cyan("║"),
  );
  console.log(chalk.bold.cyan("╚══════════════════════════════════════════╝"));
  console.log(`  Campaign: ${chalk.bold(campaign)}`);
  console.log(`  Mode:     ${mode}`);
  console.log();
}

export function stepHeader(index: number, total: number, label: string): void {
  console.log(
    chalk.dim(`[${index}/${total}]`) +
      " " +
      chalk.bold(label),
  );
}

export function leadOk(id: string, detail: string): void {
  console.log(`  ${chalk.green("✓")} ${chalk.bold(id)} — ${detail}`);
}

export function leadSkip(id: string, detail: string): void {
  console.log(`  ${chalk.yellow("○")} ${chalk.bold(id)} — ${detail}`);
}

export function leadFail(id: string, detail: string): void {
  console.log(`  ${chalk.red("✗")} ${chalk.bold(id)} — ${detail}`);
}

export function summary(stats: {
  researched: number;
  drafted: number;
  sent: number;
  dryRun: number;
  skipped: number;
  failed: number;
  artifactDir: string;
}): void {
  console.log();
  console.log(chalk.bold("── Summary ──────────────────────────────"));
  console.log(`  Research: ${stats.researched}`);
  console.log(`  Drafts:   ${stats.drafted}`);
  console.log(`  Sent:     ${stats.sent}`);
  console.log(`  Dry-run:  ${stats.dryRun}`);
  console.log(`  Skipped:  ${stats.skipped}`);
  console.log(`  Failed:   ${stats.failed}`);
  console.log(`  Artifacts:${chalk.dim(` ${stats.artifactDir}`)}`);
  console.log();
}

export async function confirm(message: string, assumeYes: boolean): Promise<boolean> {
  if (assumeYes) return true;
  if (!input.isTTY) {
    console.log(
      chalk.yellow(
        "Non-interactive terminal: pass --yes to approve, or run in a TTY.",
      ),
    );
    return false;
  }
  const rl = createInterface({ input, output });
  try {
    const answer = await rl.question(`${message} ${chalk.dim("[y/N]")} `);
    return /^y(es)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}
