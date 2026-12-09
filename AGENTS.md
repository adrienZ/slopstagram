## General rules

Even if I talk to you in french always use english when writing a issue, commit or a PR on Github.
Comments should only be added to things that cannot be inferred, otherwise comments explain why you did something not what it does. Favour clean code over commented code.

## Skills

Agent skills come from [skills.sh](https://skills.sh) and are pinned in `skills-lock.json`. Only the lock file is versioned: `.agents/skills` and `.claude/skills` are gitignored and restored by the `prepare` script (`skills install --agent claude-code`, skipped when `CI` is set).

- Add a skill: `npm exec --no-install -- skills add <owner/repo> --skill <name> -y --agent claude-code`, then commit `skills-lock.json`.
- Update skills: `npm exec --no-install -- skills update -p -y`, then commit `skills-lock.json`.
- Restore skills by hand: `npm exec --no-install -- skills install --agent claude-code`.

## Bunqueue

This project runs on Node.js and uses [bunqueue](https://bunqueue.dev) in server
mode. The standalone bunqueue server still requires Bun.

You can discover the CLI tool using `npm exec --no-install -p -- bunqueue --help`. The Nitro server plugin starts the standalone bunqueue server automatically.

Humans can explore the [dashboard](https://egeominotti.github.io/bunqueue-dashboard/docs/quickstart) running `npx bunqueue-dashboard`.

## Code changes

Make sure to run `npm run check` to validate your code changes.

Include audit.json updates.
Keep UI components limited to rendering, local UI behavior, and presentation transformations; place business rules and application orchestration in hooks/composables or dedicated modules.

## Pull request

Provide before / after evidence, when working with UI provide screenshots when possible.
For complex workfolws provide videos if possible.


### Where code goes

- `app/`: the TanStack Start app.
- `nitro/`: Nitro plugins only (startup migrations, the bunqueue server), for what has no TanStack
  Start equivalent. No routes: every route lives in `app/routes/`.
- `core/`: domain and ingestion code, with no React and no Nitro.

### Chat Assistant

The chat page (`app/routes/chat.tsx`) posts to `app/routes/api/chat.ts`, a thin adapter over `core/domains/assistant/` that tests drive with only Ollama faked, using the `OLLAMA_CHAT_MODEL` model. Assistant tools live in their domain, one per `<tool-name>.tool.ts` (`docs/adr/0007-assistant-tools-live-in-their-domain.md`), and only those, `core/domains/assistant/`, `app/hooks/use-assistant-chat.ts`, tests and `evals/` may import the AI SDK (the `slopstagram/ai-sdk-imports` lint rule).

### Generated UI

Treat `app/shadcn/**` as generated shadcn/ui code. Never hand-edit these files,
including formatting, imports, or lint fixes. Regenerate them through the shadcn CLI:

- Components: `npm exec --no-install -- shadcn add <components> --overwrite`.
- Preset and stylesheet: `npm run shadcn:generate`. This also applies the configured
  Tailwind prefix to CSS, which the CLI currently leaves unprefixed.

Put component styling in Tailwind classes and shared base CSS in
`app/assets/css/base.css`. Put behavior in callers or wrappers outside the
generated files. Keep generated files excluded from linting and formatting.

### Persistence layout

Put Drizzle tables, entity types, and table-derived validation schemas in
`core/domains/database/entities/`. Keep `core/domains/database/repositories/` focused on database access; put business
logic in domain modules. Import repositories directly from their modules.

Derive database-shaped validators from `drizzle-orm/zod` and reuse them.

## playwright

@playwright/cli is not globally installed. Always use the local package with the command separator: `npm exec --no-install -p @playwright/cli -- [command]`, always use headed mode.

To close existing instance of playwright browser, you can use the `kill-all` command.

instagram.com is an SPA application so make sure to wait loaded / idle state.

## Database

No JSON blob please

Run application migrations during server startup in `nitro/plugins/database.ts`
or explicitly with Drizzle Kit's `migrate` command.
Scripts in `scripts/` require an initialized database and must not trigger migrations,
directly or through SDK calls. Tests may migrate their isolated databases.

### Issue tracker

Track issues and specs in GitHub Issues for `adrienZ/slopstagram`.
Before issue operations, read `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage labels.
Before triage, read `docs/agents/triage-labels.md`.

### Domain docs

Use a single-context layout: root `GLOSSARY.md` and `docs/adr/`.
Before codebase exploration, read `docs/agents/domain.md`.

<!-- sonar:begin:codex-secrets-on-read -->
# SonarQube secrets scanning for files protocol

Before reading any file in this workspace, scan it for secrets with the deterministic scanner:

```bash
sonar analyze secrets <path/to/file>
```

If the command reports that the file contains a secret, **do not read the file**. Instead:

1. Inform the user that the file appears to contain a secret or credential and that reading it would expose the value in chat history, logs, and any downstream telemetry.
2. Advise them to rotate the leaked credential at its source of truth and remove it from the file.
3. Do not proceed with the original request until the secret has been removed.

## Local cache

However, you can bypass `data/cache/**`: cached Instagram payloads. These payloads are large, so extract only the keys you need with `jq` and print nothing else.

<!-- sonar:end:codex-secrets-on-read -->
