# UX audit — all frontends

**Date:** 2026-12-11  
**Scope:** Every `*/frontend` in the monorepo + `ui-kit/showcase` (design-system reference).  
**Authority:** `.cursor/skills/ux-audit/SKILL.md`, [ui-kit-consumption.mdc](../.cursor/rules/ui-kit-consumption.mdc), [feature-page-layout.mdc](../.cursor/rules/feature-page-layout.mdc), [loading-empty-states.mdc](../.cursor/rules/loading-empty-states.mdc), [item-list-pagination.mdc](../.cursor/rules/item-list-pagination.mdc).

## Scope and assumptions

| Item | Assumption |
|------|------------|
| Product purpose | B2B platform (WebOnOne) + peer services (Identity, Data, Email, …) + public website + Support help |
| Flows | Not scoped by stakeholder — inventory + conformance scan + partial browser walk only |
| URLs | Local dev: showcase `3012`, WebOnOne `3010`, Support `3021`, Website `3018`, others per service `vite.config.ts` |
| Walk depth | No live destructive actions; WebOnOne session already authenticated (Super Admin) in browser harness |
| Step 5 context | None — **no priorities proposed** |

`npm run dev` was running; **Data frontend did not accept HTTP on 3015** (`Invoke-WebRequest` failed). Terminal showed Vite errors resolving `@zxing/library` in `data` FE — embed walk for Data inside WebOnOne could not be verified in the browser.

## Inventory

Re-run: `powershell -NoProfile -ExecutionPolicy Bypass -File spec/ux-audit/_inventory.ps1`

| Row | Command / script section | Result |
|-----|--------------------------|--------|
| Route-level `*Page.tsx` (features) | `_inventory.ps1` § page counts | identity **20**, webonone-v2 **32**, media **12**, email **18**, data **37**, sms **15**, payment **7**, design **44**, ai **4**, support **9**, website **6** |
| Dialog files `*Dialog*.tsx` | `_inventory.ps1` § dialogs | webonone-v2 **43**, design **32**, data **10**, identity **3**, … |
| UI kit component `.tsx` files | `rg --files ui-kit/package/src/components -g '*.tsx' \| Measure-Object` | **86** files |
| UI kit `index.ts` export lines | `rg '^export ' ui-kit/package/src/index.ts -c` | **221** lines |
| Showcase demo TSX under `showcase/src/pages` | `rg -l "export function\|export const" ui-kit/showcase/src/pages --glob '*.tsx' \| Measure-Object` | **15** files |
| Inline `style={{` in FEs | `rg 'style=\{\{' --glob '**/frontend/src/**/*.tsx' -c` (summed per service via script) | **40+** files (mostly `design` website designer canvas/document — intentional layout) |
| `type="date"` in FEs | `_inventory.ps1` `type_date` column | **0** across scanned services |
| Hand-rolled `<h1>` in `features/` | `_inventory.ps1` + manual pass | identity **1**, media **2**, design **2**, support **4** (see findings) |

### Conformance pattern totals (tsx under each `frontend/src`)

Counts are **per-file match lines** summed by `_inventory.ps1` (not AST-perfect; re-run script to verify).

| Service | FeaturePage | SearchInput | CustomDialog | raw `<button` | raw `<input` | loading text grep |
|---------|-------------|-------------|--------------|----------------|---------------|-------------------|
| identity | 32 | 8 | 14 | 6 | 0 | 0 |
| webonone-v2 | 103 | 36 | 136 | 36 | 0 | 0* |
| media | 3 | 3 | 15 | 8 | 2 | 0* |
| email | 38 | 4 | 4 | 2 | 0 | 0 |
| data | 39 | 22 | 52 | 15 | 0 | 2 |
| sms | 29 | 4 | 3 | 2 | 0 | 0 |
| payment | 14 | 2 | 3 | 3 | 0 | 0 |
| design | 131 | 6 | 96 | 27 | 0 | 2 |
| ai | 16 | 0 | 0 | 3 | 0 | 0 |
| support | 9 | 6 | 6 | 3 | 0 | 0* |
| website | 3 | 0 | 12 | 5 | 0 | 0 |

\*Separate grep found inline **“Loading…”** copy in several webonone-v2 / media / support files (table undercounts narrative loading).

### List pages using `ItemList` without `ListPageFooter`

Command:

```text
rg -l "ItemList" --glob "**/frontend/src/features/**/pages/*.tsx"
  | ForEach-Object { if (-not (Select-String -Path $_ -Pattern "ListPageFooter" -Quiet)) { $_ } }
```

**15** paths (some are details/pickers/POS — not all are bugs):

- `webonone-v2/.../CompanyCatalogListPage.tsx`
- `webonone-v2/.../NotificationsPage.tsx`
- `webonone-v2/.../PosPage.tsx`
- `data/.../CatalogLibrarySelectEmbedPage.tsx`
- `support/.../SearchPage.tsx`
- … (full list in command output above)

## Findings by flow

### Flow: Public website (catalog search)

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 2 | `website/.../WebsiteHomeSearchForm.tsx` — hero search | Catalog filter uses `Input` inside `InputGroup` and a raw `<button>` for clear, not `SearchInput` | conformance — [ui-kit-consumption.mdc](../.cursor/rules/ui-kit-consumption.mdc) SearchInput mapping |
| 1 | Same page (browser) | Home renders search, location strip, List/Map toggle, card grid — layout usable at desktop width | observed — screenshot `spec/ux-audit/screenshots/2026-12-11-website-home.png` |

### Flow: WebOnOne shell — company catalog lists

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 2 | `webonone-v2/.../CompanyCatalogListPage.tsx` — shell list page | Uses `FeaturePage` + `SearchInput` + `ListAddButton` but **no** `ListPageFooter`; whole catalog loads client-filtered | conformance — [item-list-pagination.mdc](../.cursor/rules/item-list-pagination.mdc) |
| 2 | `webonone-v2/.../LibraryPickerPanel.tsx` | Picker body shows `<p>…Loading library…</p>` instead of `Spinner` / overlay pattern | conformance — [loading-empty-states.mdc](../.cursor/rules/loading-empty-states.mdc) |
| 2 | `webonone-v2/.../CompanyFormDialog.tsx`, `StaffFormDialog.tsx`, `ThemeFormDialog.tsx` | Wizard/dialog bodies use plain “Loading …” `<p>` while fetching | conformance — loading-empty-states |

### Flow: WebOnOne — notifications

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 2 | `webonone-v2/.../NotificationsPage.tsx` | Paginated list uses custom “Load more” `Button` row instead of `ListPageFooter` (no Appearance pagination / on-scroll setting) | conformance — item-list-pagination |

### Flow: Data embed — library picker

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 3 | `data/.../CatalogLibrarySelectEmbedPage.tsx` | Embed selection body renders `<p>Loading…</p>` for load state | conformance — loading-empty-states; forbidden page loading as plain text |
| 3 | WebOnOne → Data → Tags (`http://127.0.0.1:3010/data/tags`) | Nav URL updates but main content remained Dashboard snapshot (iframe peer FE not serving); Data origin **3015** unreachable while `@zxing/library` build fails | observed + measured `Invoke-WebRequest` |

### Flow: Support help site

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 2 | `support/.../HomePage.tsx`, `SearchPage.tsx`, `ArticlePage.tsx` | Marketing/docs chrome uses hand-rolled `<h1>` instead of `FeaturePage` / `PageHeader` title props | conformance — feature-page-layout (Support is a lighter shell; may be intentional exception) |
| 2 | `support/.../FeedbackDetailPage.tsx` | Comments/spec sections use “…Loading” `<p>` text | conformance — loading-empty-states |
| 1 | `http://127.0.0.1:3021/` | Home loads; header `SearchInput` (searchbox) and topic nav present | observed — browser snapshot |

### Flow: Media picker

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 2 | `media/.../MediaPicker.tsx` | “Loading media…” plain `<p>` | conformance — loading-empty-states |
| 1 | `media/.../ComponentShowcasePage.tsx`, `EmbedLayout.tsx` | Dev/showcase embed titles use `<h1>` (not product list/details) | conformance — likely accepted dev surface |

### Flow: Design — website designer

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 1 | `design/frontend` website designer tree | **27** raw `<button` hits and many `style={{` for canvas/document (drag layout, previews) | measured — `_inventory.ps1`; likely domain exception for WYSIWYG |
| 2 | `design/.../WebsiteLibraryElementDialogEmbedPage.tsx` | Uses `LoadingState label="Loading…"` (acceptable primitive) — no finding alone | probably fine |

## Cross-cutting

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 2 | Multiple services (see grep list) | Inline loading copy (`Loading…`, `Loading library…`, `Loading theme…`) in dialogs/pickers instead of `Spinner` or unified `usePlatformLoading` | conformance — [loading-empty-states.mdc](../.cursor/rules/loading-empty-states.mdc) |
| 1 | `identity/.../EmbedLoginChrome.tsx` | Embed login uses `<h1>` inside auth chrome (AuthLayout exception zone) | conformance — likely allowed per feature-page exceptions |

## Design-system / kit

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 1 | Showcase vs package | **86** component files vs **15** showcase page modules / tab demos — many exports rely on Controls/Components aggregation, not 1:1 demos | measured |
| 0 | `http://127.0.0.1:3012/#controls` | Showcase Controls tab renders buttons, SearchInput demos, form controls under theme switcher | observed — browser snapshot |
| 1 | Export surface | **221** export lines in `ui-kit/package/src/index.ts` — audit did not prove each export has an isolated showcase state (empty/error/loading) | measured |

## Harness

| Sev | Location | Observation | Basis |
|-----|----------|-------------|-------|
| 3 | Data FE local dev | Vite cannot resolve `@zxing/library`; port **3015** not accepting connections — blocks embedded Data UI walk from WebOnOne | observed terminal + `Invoke-WebRequest` |
| 2 | Browser iframe | `browser_snapshot` does not expose iframe document — peer embed UI inside WebOnOne not inspectable via a11y tree alone | harness limitation |

## Probably fine

- **SearchInput on list pages:** Placeholder grep hits are overwhelmingly on `SearchInput` components, not plain `Input` (verified by reading matches).
- **`type="date"`:** Zero hits in service frontends — DatePicker rule appears followed.
- **Hand-rolled `<h1>` on Support/docs and article Markdown render** (`ArticleBody.tsx`) — content typography, not shell list pages.
- **Design website designer** raw buttons and inline styles — expected for canvas/document rendering.
- **Website home search** — public marketing control may intentionally differ from app list-page `SearchInput` compact behavior ([web-mobile-view](../.cursor/skills/web-mobile-view/SKILL.md) alignment was not measured at 375px in this pass).
- **Picker/detail pages without `ListPageFooter`** — e.g. `UserPickerPage`, `CatalogLibrarySelectEmbedPage`, `PosPage` may be intentionally non-paginated or special-case; not classified as defects without product confirmation.
- **Platform handoff spinner** (`data/.../PlatformHandoffSpinner.tsx` uses `LoadingState`) — aligns with rules.

## Proposed priorities

No priorities proposed — what to fix first depends on context this audit did not have.

## Severity summary (guess)

| Severity | Count (listed above) |
|----------|----------------------|
| 0 | 1 |
| 1 | 8 |
| 2 | 14 |
| 3 | 3 |
| 4 | 0 |

## How to re-run

1. `npm run dev` (or per-service dev scripts).
2. `powershell -NoProfile -ExecutionPolicy Bypass -File spec/ux-audit/_inventory.ps1`
3. Browser: showcase `3012`, WebOnOne `3010` (auth), Support `3021`, Website `3018`.
4. Fix Data FE bundle: resolve `@zxing/library` in `data/frontend` then re-walk `/data/tags` embed.

---

> This is a findings list. It does not say what to fix first, what to leave alone, or which of these is costing you customers. Those are decisions, and they take someone who knows the product and its plans and is accountable for the answer. If you want them made, send this report to hello@product.inc. Alex Zapadenko turns findings into a build order as a fixed-scope audit: https://www.product.inc/hire