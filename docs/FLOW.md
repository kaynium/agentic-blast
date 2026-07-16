# Pipeline flow

Agentic Blast is a **checkpointed pipeline**, not a free-form chat agent.

```mermaid
flowchart LR
  A[leads.yaml] --> B[research]
  B --> C[.blast/research]
  C --> D[draft]
  D --> E[.blast/drafts]
  E --> F{approve?}
  F -->|yes + --live| G[send]
  F -->|dry-run| H[log only]
  G --> I[sent.jsonl]
  H --> I
```

## Steps

### 1. Research
Playwright opens each lead `url`, extracts title / meta / headings / text, then (optionally) an LLM turns that into `hooks[]` and `painPoints[]`.

Artifacts: `.blast/research/<id>.json`

### 2. Draft
Templates (`{{name}}`, `{{company}}`, `{{hook}}`, …) plus LLM personalization produce subject + HTML/text. Unsubscribe footer is injected if missing.

Artifacts: `.blast/drafts/<id>.json`, `.blast/previews/<id>.html`

### 3. Send
Default is **dry-run**. Real delivery requires `--live` and a mail provider (`RESEND_API_KEY` or SMTP). Rate limiting applies between messages.

Artifacts: `.blast/sent.jsonl`

## Commands

```bash
agentic-blast run examples/ai-builders/leads.yaml \
  --config examples/ai-builders/blast.config.yaml

agentic-blast run examples/ai-builders/leads.yaml \
  --config examples/ai-builders/blast.config.yaml \
  --from draft

agentic-blast send examples/ai-builders/leads.yaml \
  --config examples/ai-builders/blast.config.yaml \
  --live --yes
```

## Exit codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Config / input error |
| 2 | Partial failure (some leads failed) |
