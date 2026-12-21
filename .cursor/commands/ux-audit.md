# UX audit (read-only findings)

Run the workflow in [`.cursor/skills/ux-audit/SKILL.md`](../skills/ux-audit/SKILL.md). **Do not edit product code** during the audit.

## Arguments

`/ux-audit`, `/ux-audit webonone`, `/ux-audit ui-kit`, `/ux-audit all-frontends`, `/ux-audit mobile`

| Argument | Scope |
|----------|--------|
| *(none)* | Ask step 1 questions; if unanswered, use monorepo defaults in the skill |
| `ui-kit` | Showcase `http://127.0.0.1:3012` + `ui-kit/package` exports vs demos |
| `webonone` | `webonone-v2/frontend` + `http://127.0.0.1:3010` |
| `all-frontends` | Every `*/frontend` + showcase; inventory conformance greps per service |
| `mobile` | `mobile/` + `packages/mobile-ui/` |

## Permissions — auto-run

Pre-authorize read-only shell (`rg`, `git`, `node` inventory scripts), **cursor-ide-browser** MCP, and writes under `spec/ux-audit/` for the report file. No `git commit` unless the user explicitly asks to save the report.

## Finish report

Summarize: scope, assumptions, inventory table (with commands), finding count by severity, path to saved report (if any), and whether step 5 priorities were omitted per skill rules.