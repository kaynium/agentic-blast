# Agentic Blast — Implementation Plan

Open-source toolkit for AI developers: research leads with a Playwright browser agent, personalize outreach with an LLM, then blast email via Resend/SMTP — with an elegant, checkpointed flow.

**Principle:** dry-run by default, human approve before send, clone → configure → run.

---

## Goals

- Help AI builders ship personalized outreach without glue-code hell
- Elegant, reproducible pipeline (not a opaque chat agent)
- Safe defaults for marketing ethics (rate limit, unsubscribe footer, preview)
- GitHub-ready: clear README, examples, MIT license

## Non-goals (v1)

- Visual workflow UI
- Cloudflare / cloud adapters
- CRM sync, LinkedIn/X sending, A/B testing
- Auto-send without explicit `--live`

---

## Stack

| Layer | Choice |
|-------|--------|
| Language | TypeScript, Node 20+ |
| Package | ESM, `tsx` for dev |
| CLI | `commander` |
| Browser | Playwright |
| Validation | Zod |
| LLM | OpenAI-compatible API (env-based) |
| Email | Resend primary, nodemailer SMTP fallback |
| Config | `blast.config.ts` + `.env` |

---

## Phases

### Phase 0 — Repo skeleton (½ day)

- [ ] `package.json`, `tsconfig.json`, ESM setup
- [ ] Folder layout:
  ```
  src/
    cli/
    flow/
    browser/
    compose/
    mail/
    config/
    types/
  examples/
  docs/
  ```
- [ ] `.env.example`, `.gitignore`, `LICENSE` (MIT), `README.md` stub
- [ ] Scripts: `dev`, `build`, `start`, `blast`

**Done when:** `npx tsx src/cli/index.ts --help` prints commands.

---

### Phase 1 — Config & types (½ day)

- [ ] Zod schemas: `Lead`, `Campaign`, `BlastConfig`, `ResearchResult`, `Draft`
- [ ] Load config from `blast.config.ts` / YAML + env (`OPENAI_API_KEY`, `RESEND_API_KEY`, SMTP_*)
- [ ] Lead loader: CSV + YAML (`examples/leads.yaml`)

**Done when:** loading sample leads + config throws clear Zod errors on bad input.

---

### Phase 2 — Browser research agent (1–2 days)

- [ ] Playwright session helper (headless default, `--headed` flag)
- [ ] Research step per lead:
  - Visit `lead.url` (or company homepage)
  - Extract title, meta, key headings, short page summary
  - Optional: LLM structured extract → `{ company, product, painPoints, hooks[] }`
- [ ] Persist results to `.blast/research/<lead-id>.json`
- [ ] Checkpoint: skip already-researched leads unless `--force`

**Done when:** `blast research examples/leads.yaml` writes research JSON for each lead.

---

### Phase 3 — Compose / personalize (1 day)

- [ ] Template engine (simple mustache-style or tagged strings)
- [ ] LLM composer: research + template → `{ subject, html, text }`
- [ ] Tone presets: `builder`, `founder`, `engineer`
- [ ] Write drafts to `.blast/drafts/<lead-id>.json`
- [ ] `blast draft` command + `blast preview` (print to terminal / open HTML file)

**Done when:** dry drafts look personalized and cite research hooks.

---

### Phase 4 — Mailer + blast flow (1 day)

- [ ] Mail adapters: `ResendMailer`, `SmtpMailer`
- [ ] Rate limiter (e.g. N emails/minute)
- [ ] Required unsubscribe footer injection
- [ ] `blast send` requires `--live`; without it, only logs what would send
- [ ] Optional `--yes` to skip interactive approve; default prompts Y/n per batch or first N
- [ ] Send log: `.blast/sent.jsonl`

**Done when:** dry-run shows payload; `--live` sends one real test email.

---

### Phase 5 — Orchestrator `blast run` (½–1 day)

- [ ] Single pipeline: research → draft → (approve) → send
- [ ] Step flags: `--from research|draft|send`, `--dry-run` (default), `--live`
- [ ] Elegant progress: step banners, per-lead status, final summary table
- [ ] Exit codes: 0 ok, 1 config/input error, 2 partial send failure

**Done when:** one command runs the full demo campaign end-to-end in dry-run.

---

### Phase 6 — Example campaign + docs (½–1 day)

- [ ] `examples/ai-builders/` — sample leads, config, email template about AI tooling
- [ ] README: quickstart, architecture diagram (mermaid), ethics section, env vars
- [ ] `docs/FLOW.md` — explain the pipeline
- [ ] `docs/EXTENDING.md` — how to add a mailer / custom research prompt
- [ ] CONTRIBUTING.md, CODE_OF_CONDUCT.md (short)

**Done when:** stranger can clone, copy `.env.example`, run example dry-run in <10 minutes.

---

### Phase 7 — Polish for GitHub (½ day)

- [ ] `npm pack` / bin entry `agentic-blast`
- [ ] CI: typecheck + lint on PR (GitHub Actions)
- [ ] Screenshot or terminal recording in README
- [ ] Tag `v0.1.0`

---

## CLI surface (v1)

```bash
agentic-blast research <leads> [--headed] [--force]
agentic-blast draft <leads> [--tone builder]
agentic-blast preview [draft-id]
agentic-blast send <leads> [--live] [--yes]
agentic-blast run <leads> [--live] [--yes] [--from step]
```

---

## Elegant flow (UX)

1. Banner with campaign name + mode (`DRY-RUN` vs `LIVE`)
2. Steps as a vertical checklist that fills in (research ✓ → draft ✓ → approve → send)
3. Per-lead one-liner: `✓ acme.ai — researched (3 hooks)`
4. Final report: sent / skipped / failed + path to artifacts

---

## Safety & ethics (ship with product)

- Dry-run default
- Explicit `--live` for real sends
- Rate limiting
- Unsubscribe link/footer required in templates
- No scraping behind login in v1 examples
- README warning: respect CAN-SPAM / local law; only email opted-in or legitimate interest leads

---

## Suggested build order (concrete)

| Day | Focus |
|-----|--------|
| 1 | Phase 0–1 skeleton + config + leads |
| 2 | Phase 2 browser research |
| 3 | Phase 3 compose + preview |
| 4 | Phase 4–5 mailer + `run` orchestrator |
| 5 | Phase 6–7 examples, docs, CI, v0.1.0 |

---

## Success criteria

- [ ] Full dry-run demo works from README alone
- [ ] At least one real send via Resend in `--live` mode
- [ ] Typesafe public surfaces (Zod + exported types)
- [ ] Clear extension points for community PRs

---

## After v0.1 (backlog)

- Cloudflare Agents / Browser Rendering adapter
- Local LLM (Ollama) preset
- Webhook on send complete
- Simple TUI approve UI
- Plugin hooks (`beforeSend`, `afterResearch`)
`}