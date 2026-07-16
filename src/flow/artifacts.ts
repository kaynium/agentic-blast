import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import type { Draft, ResearchResult, SendRecord } from "../types.js";

export class ArtifactStore {
  readonly root: string;

  constructor(artifactDir = ".blast") {
    this.root = resolve(artifactDir);
    mkdirSync(join(this.root, "research"), { recursive: true });
    mkdirSync(join(this.root, "drafts"), { recursive: true });
    mkdirSync(join(this.root, "previews"), { recursive: true });
  }

  researchPath(leadId: string): string {
    return join(this.root, "research", `${leadId}.json`);
  }

  draftPath(leadId: string): string {
    return join(this.root, "drafts", `${leadId}.json`);
  }

  hasResearch(leadId: string): boolean {
    return existsSync(this.researchPath(leadId));
  }

  hasDraft(leadId: string): boolean {
    return existsSync(this.draftPath(leadId));
  }

  saveResearch(result: ResearchResult): void {
    writeFileSync(
      this.researchPath(result.leadId),
      JSON.stringify(result, null, 2),
      "utf8",
    );
  }

  loadResearch(leadId: string): ResearchResult | null {
    if (!this.hasResearch(leadId)) return null;
    return JSON.parse(readFileSync(this.researchPath(leadId), "utf8")) as ResearchResult;
  }

  saveDraft(draft: Draft): void {
    writeFileSync(
      this.draftPath(draft.leadId),
      JSON.stringify(draft, null, 2),
      "utf8",
    );
    writeFileSync(
      join(this.root, "previews", `${draft.leadId}.html`),
      draft.html,
      "utf8",
    );
  }

  loadDraft(leadId: string): Draft | null {
    if (!this.hasDraft(leadId)) return null;
    return JSON.parse(readFileSync(this.draftPath(leadId), "utf8")) as Draft;
  }

  appendSend(record: SendRecord): void {
    appendFileSync(
      join(this.root, "sent.jsonl"),
      `${JSON.stringify(record)}\n`,
      "utf8",
    );
  }
}
