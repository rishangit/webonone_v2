# Agent delegation map

This monorepo has multiple runnable services, a shared UI library, and shared contract packages under `packages/`. Each service has a **subagent** (`.cursor/agents/`) and a **skill** (`.cursor/skills/`). Agents and skills are scoped by service folder and `.cursor/rules/` — they do not depend on `spec/`.

**Orchestrator:** [.cursor/agents/platform-orchestrator.md](.cursor/agents/platform-orchestrator.md) · [skill](.cursor/skills/platform-orchestrator/SKILL.md)

## Shared packages (`packages/`)

Cross-service libraries that are **not** UI Kit and **not** microservices. See [packages/README.md](packages/README.md).

| Package | Purpose |
|---------|---------|
| `@webonone/platform-nav` | Cross-service redirect, auth-code handoff, return URL validation |
| `@webonone/platform-embed` | Platform nav iframe embed URL builder, JWT postMessage, PlatformServiceFrame |
| `@webonone/media-embed` | Media iframe embed URL builder, postMessage types, React hooks |
| `@webonone/store-kit` | Redux slice + redux-observable epics factories for list/detail CRUD (`createCatalogFeatureStore`, `createPaginatedFeatureStore`), cache utils, catalog hooks |
| `@webonone/mobile-ui` | React Native UI kit (NativeWind) for the Expo app — header, drawer, lists, forms. Not `@webonone/ui-kit` (web/Radix). |
| `@webonone/i18n` | Locale plumbing (`en`/`si`), shared `common` JSON, `lng` query/storage helpers |

Root: `npm run build:platform-nav`, `npm run build:platform-embed`, `npm run build:media-embed`, `npm run build:store-kit`, `npm run build:i18n`. Parent agent owns new entries under `packages/*`.

### Cross-cutting skills

| Skill | Description |
|-------|-------------|
| [core-hosted-peer-dialog](.cursor/skills/core-hosted-peer-dialog/SKILL.md) | Any dialog box / dialog window (create/edit/wizard/selection) in a peer FE — host chrome + `/embed/dialogs/…` body when embedded in WebOnOne |
| [form-creation](.cursor/skills/form-creation/SKILL.md) | Matching Zod validation on frontend + backend, required-field asterisks, inline errors via `@webonone/ui-kit` (web) or `@webonone/mobile-ui` (mobile) |
| [item-list](.cursor/skills/item-list/SKILL.md) | Gapped glass-card list rows, themed shadow hover, per-item 3-dot menus via `ItemList` primitives (web or mobile) |
| [details-page-cards](.cursor/skills/details-page-cards/SKILL.md) | Profile/details pages: `Card` sections in 3-col left(2)+right(1) stacks, equal `gap-6`, page-level Edit |
| [details-page-wizard-edit](.cursor/skills/details-page-wizard-edit/SKILL.md) | Wizard-backed details: Overview `ImageCarousel` when images exist; per-card Edit → shared wizard |
| [feature-store](.cursor/skills/feature-store/SKILL.md) | List/detail CRUD stores via `@webonone/store-kit` factories (`createCatalogFeatureStore`, `createPaginatedFeatureStore`), Tier-2 epic composition |
| [toast-notifications](.cursor/skills/toast-notifications/SKILL.md) | `useToast` for mutation API success/fail (web ui-kit or mobile-ui); soft warnings stay silent |
| [date-display](.cursor/skills/date-display/SKILL.md) | User-visible dates as `Oct 10, 2026` via shared `DISPLAY_DATE_OPTIONS` and locale-aware helpers |
| [help-articles](.cursor/skills/help-articles/SKILL.md) | User-visible WebOnOne (and shell) features must get Support Markdown how-tos (`en` + `si`) in the same task |
| [website-designer-addons](.cursor/skills/website-designer-addons/SKILL.md) | Design website WebpageEditor addons — registry, settings tabs, data binding roles |
| [web-mobile-view](.cursor/skills/web-mobile-view/SKILL.md) | Phone-width web item details use maximum content width (`px-0` below `sm`) so they match the Expo `FeatureScreen` inset |
| [ui-consistency](.cursor/skills/ui-consistency/SKILL.md) | Before any feature UI: search the app and UI kit, reuse the match, extract duplicated markup into a shared component |
| [ux-audit](.cursor/skills/ux-audit/SKILL.md) | Read-only UX findings pass: inventory routes by screen type, walk flows in the browser, score against ui-kit and `.cursor/rules` — not implementation |

## Service agents

| Agent | Root | Subagent | Skill |
|-------|------|--------|-------|
| Identity | `identity/` | [identity-agent](.cursor/agents/identity-agent.md) | [skill](.cursor/skills/identity-agent/SKILL.md) |
| UI Kit | `ui-kit/` | [ui-kit-agent](.cursor/agents/ui-kit-agent.md) | [skill](.cursor/skills/ui-kit-agent/SKILL.md) |
| WebOnOne v2 | `webonone-v2/` | [webonone-agent](.cursor/agents/webonone-agent.md) | [skill](.cursor/skills/webonone-agent/SKILL.md) |
| Media | `media/` | [media-agent](.cursor/agents/media-agent.md) | [skill](.cursor/skills/media-agent/SKILL.md) |
| Data | `data/` | [data-agent](.cursor/agents/data-agent.md) | [skill](.cursor/skills/data-agent/SKILL.md) |
| SMS | `sms/` | [sms-agent](.cursor/agents/sms-agent.md) | [skill](.cursor/skills/sms-agent/SKILL.md) |
| Mobile | `mobile/` + `packages/mobile-ui/` | [mobile-agent](.cursor/agents/mobile-agent.md) | [skill](.cursor/skills/mobile-agent/SKILL.md) |
| Payment | `payment/` | [payment-agent](.cursor/agents/payment-agent.md) | [skill](.cursor/skills/payment-agent/SKILL.md) |
| Design | `design/` | [design-agent](.cursor/agents/design-agent.md) | [skill](.cursor/skills/design-agent/SKILL.md) |
| AI | `ai/` | [ai-agent](.cursor/agents/ai-agent.md) | [skill](.cursor/skills/ai-agent/SKILL.md) |
| Support | `support/` | [support-agent](.cursor/agents/support-agent.md) | [skill](.cursor/skills/support-agent/SKILL.md) |
| Website | `website/` | — | Public marketing/search site (FE :3018, BE :4018); proxies catalog search to WebOnOne |
| Desktop | `desktop/` | [desktop-agent](.cursor/agents/desktop-agent.md) | [skill](.cursor/skills/desktop-agent/SKILL.md) |
| UI consistency | any frontend / mobile UI | [ui-consistency-agent](.cursor/agents/ui-consistency-agent.md) | [skill](.cursor/skills/ui-consistency/SKILL.md) |

AI tools: peers publish `jsonSchema` + optional `argCompletion`; AI stays generic — [.cursor/rules/ai-capabilities.mdc](.cursor/rules/ai-capabilities.mdc).

Company registration, memberships, platform roles, and super-admin approval are a **WebOnOne v2 feature** (backend + Basic Settings UI). See [spec/1.6.0](../spec/1.6.0/README.md).

## What the parent agent does

1. Classify which service roots the task affects.
2. If the task adds or changes user-visible UI, run **ui-consistency-agent** first and wait for the reuse report — [ui-consistency](.cursor/skills/ui-consistency/SKILL.md). Pass that report to the product agent. Do not write feature UI before it.
3. Delegate to the matching subagent (or use the Task tool with the agent skill). The product agent reuses the reported component or kit export and extracts duplicates before adding the feature.
4. Keep root `package.json` / workspace wiring in the parent unless the task is service-only.
5. User-visible WebOnOne (or shell) changes that affect popups, OAuth, permissions, or cross-origin handoffs: product agent returns a **desktop shell** assessment; delegate **desktop-agent** when the shell must change (see [desktop-agent skill](.cursor/skills/desktop-agent/SKILL.md)).
6. If the change is **user-visible** in WebOnOne (or a peer in the shell), also update Support help or delegate **support-agent** — [help-articles](.cursor/skills/help-articles/SKILL.md). Do not treat the product PR as done with stale how-tos.
7. Merge subagent results and run verification.

## Dev commands (repo root)

| Command | Runs |
|---------|------|
| `npm run dev` | All services including website |
| `npm run dev:identity` | Identity FE + BE |
| `npm run dev:ui-kit` | UI Kit showcase |
| `npm run dev:webonone` | WebOnOne FE + BE |
| `npm run dev:media` | Media FE + BE |
| `npm run dev:data` | Data FE + BE |
| `npm run dev:sms` | SMS FE + BE |
| `npm run dev:payment` | Payment FE + BE |
| `npm run dev:design` | Design FE + BE |
| `npm run dev:ai` | AI FE + BE |
| `npm run dev:support` | Support help site FE + BE |
| `npm run dev:website` | Website FE + BE |
| `npm run mobile` | Mobile Expo app (not in root `dev`) |
| `npm run mobile:web` | Mobile app via RN Web |
| `npm run mobile:build:android` | EAS production Android App Bundle (Play Store) |
| `npm run mobile:submit:android` | Submit latest EAS Android build to Play (internal track) |
| `npm run dev:desktop` | Electron desktop shell (not in root `dev`) |
| `npm run build:desktop` | Windows NSIS installer (`desktop/release/WebOnOne-Setup.exe`) |
| `npm run build:platform-nav` | Build `@webonone/platform-nav` |
| `npm run build:platform-embed` | Build `@webonone/platform-embed` |
| `npm run build:media-embed` | Build `@webonone/media-embed` |
