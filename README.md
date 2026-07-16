# Agentic Blast

**Elegant agentic browser → personalized email blast** for AI builders.

Open-source pipeline: Playwright researches each lead, an LLM personalizes the message, then Resend/SMTP sends — with **dry-run by default**, checkpoints, and human approval.

```text
leads.yaml  →  research  →  draft  →  approve  →  blast
                 ▲ Playwright        ▲ LLM           ▲ Resend/SMTP
```

Built so AI developers can fork, learn, and ship outreach tooling faster — without opaque “chat agent” glue.

## Why

Most “AI email” demos are either (a) a giant prompt with no structure, or (b) a CRM plugin you can’t extend. Agentic Blast is a **small, typed, checkpointed flow** you can read in an afternoon and adapt for your product.

## Quick start

```bash
git clone https://github.com/fokus/agentic-blast.git
cd agentic-blast
npm install
npx playwright install chromium
cp .env.example .env
```

Dry-run the example campaign (no API keys required — uses template fallbacks):

```bash
npm run blast -- run examples/ai-builders/leads.yaml \
  --config examples/ai-builders/blast.config.yaml \
  --force
```

Preview a draft:

```bash
npm run blast -- preview firecrawl --config examples/ai-builders/blast.config.yaml
```

## CLI

```bash
agentic-blast research <leads> [--headed] [--force] [--config path]
agentic-blast draft <leads> [--tone builder|founder|engineer] [--force]
agentic-blast preview [draft-id]
agentic-blast send <leads> [--live] [--yes]
agentic-blast run <leads> [--live] [--yes] [--from research|draft|send] [--force]
agentic-blast doctor
```

| Flag | Meaning |
|------|---------|
| _(default)_ | Dry-run — nothing is emailed |
| `--live` | Actually send via Resend or SMTP |
| `--yes` | Skip the LIVE confirmation prompt |
| `--force` | Ignore cached research/drafts |
| `--headed` | Show the browser window |

## Architecture

```mermaid
flowchart LR
  L[Leads YAML/CSV] --> R[Browser agent]
  R --> A[.blast/research]
  A --> C[Composer]
  C --> D[.blast/drafts]
  D --> S[Mailer]
  S --> O[sent.jsonl]
```

| Module | Role |
|--------|------|
| `src/browser` | Playwright extract + optional LLM enrichment |
| `src/compose` | Template + tone-aware personalization |
| `src/mail` | Resend / SMTP / dry-run adapters |
| `src/flow` | Orchestrator, artifacts, rate limit |
| `src/cli` | Commander CLI + elegant progress UI |

See [docs/FLOW.md](docs/FLOW.md) and [docs/EXTENDING.md](docs/EXTENDING.md).

## Configuration

### `blast.config.yaml`

```yaml
campaign:
  name: AI Builders Outreach
  tone: builder
  subjectTemplate: "Quick idea for {{company}}"
  bodyTemplate: |
    <p>Hey {{name}},</p>
    <p>Hook: {{hook}}</p>
  unsubscribeUrl: https://example.com/unsubscribe
rateLimitPerMinute: 30
artifactDir: .blast
```

### Environment

| Variable | Purpose |
|----------|---------|
| `OPENAI_API_KEY` | Optional — enables LLM research + compose |
| `OPENAI_BASE_URL` | OpenAI-compatible endpoint (Ollama, etc.) |
| `OPENAI_MODEL` | Default `gpt-4o-mini` |
| `RESEND_API_KEY` | Recommended mail provider |
| `MAIL_FROM` | From address |
| `SMTP_*` | Fallback when Resend is unset |

## Safety & ethics

- **Dry-run is the default.** Real sends need `--live`.
- Rate limiting is built in.
- Unsubscribe footer is injected when missing.
- Only email people you have a lawful basis to contact (opt-in / legitimate interest). Respect CAN-SPAM, GDPR, and local law.
- Example leads use placeholder addresses — replace before `--live`.

## Library usage

```ts
import { loadLeads, loadBlastConfig, runPipeline } from "agentic-blast";

const leads = loadLeads("./leads.yaml");
const config = await loadBlastConfig("./blast.config.yaml");
await runPipeline(leads, config, { live: false });
```

## Roadmap

- [ ] Cloudflare Browser Rendering adapter
- [ ] Ollama preset docs
- [ ] `beforeSend` / `afterResearch` hooks
- [ ] Lightweight TUI for batch approve

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). PRs that make the flow clearer for AI developers are especially welcome.

## License

[MIT](LICENSE)
