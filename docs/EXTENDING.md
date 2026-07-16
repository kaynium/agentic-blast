# Extending Agentic Blast

## Custom mailer

Implement the `Mailer` interface and wire it in `src/mail/mailer.ts`:

```ts
import type { Draft } from "../types.js";
import type { Mailer, SendResult } from "./mailer.js";

export class MyMailer implements Mailer {
  async send(draft: Draft): Promise<SendResult> {
    // call your provider
    return { id: "msg_123", status: "sent" };
  }
}
```

Then update `createMailer()` to return your class when the right env vars are set.

## Custom research prompt

Edit the system prompt in `src/browser/research.ts` (`enrichWithLlm`). Keep the JSON shape:

```ts
{ company?, product?, painPoints?: string[], hooks?: string[] }
```

## Custom compose tone

Add a key to `ToneSchema` in `src/types.ts` and a guide string in `TONE_GUIDE` inside `src/compose/draft.ts`.

## Use as a library

```ts
import {
  loadLeads,
  loadBlastConfig,
  runPipeline,
} from "agentic-blast";

const leads = loadLeads("./leads.yaml");
const config = await loadBlastConfig("./blast.config.yaml");
await runPipeline(leads, config, { live: false });
```

## Plugin-shaped hooks (roadmap)

v0.1 keeps extension points as source edits. Planned hooks:

- `beforeSend(draft)`
- `afterResearch(result)`
- Cloudflare Browser Rendering adapter
