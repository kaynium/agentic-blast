# Contributing

Thanks for helping AI builders ship faster.

## Setup

```bash
npm install
npx playwright install chromium
cp .env.example .env
npm run blast -- doctor
```

## Dev loop

```bash
npm run blast -- run examples/ai-builders/leads.yaml \
  --config examples/ai-builders/blast.config.yaml --force
```

## Guidelines

- Keep **dry-run default** and require `--live` for real sends
- Prefer small, typed modules over mega-files
- Document new CLI flags in README
- Do not commit `.env` or `.blast/` artifacts

## PR checklist

- [ ] `npm run typecheck` passes
- [ ] Example dry-run still works
- [ ] Docs updated if behavior changed
