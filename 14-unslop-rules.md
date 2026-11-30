# 14. Unslop rules: engineering rules for AI-written code

Purpose: the patterns AI-written code most often gets wrong, as numbered rules that every task follows and every review checks. "Slop" is code that works on the happy path and fails in production: logic in controllers, no timeouts, `SELECT *`, unvalidated input, leaked secrets, untested failure modes.

The rules are stack-neutral. Examples name common tools (TypeScript, Zod, TanStack Query and so on); use your stack's equivalent. A rule that cannot apply to this project (no UI, no database, no public API) is marked not applicable in the project's copy, with the reason, never silently dropped.

## 1. How the rules are used
| When | What happens |
|---|---|
| **Gate 2** (architecture) | Rules that need an architecture choice (layering, contract source, queues, migrations, auth middleware) are decided in ADRs. |
| **Gate 3** (documents) | The agent writes `documentation/code_rules.md`: every rule below, marked **adopted**, **adapted** (with the project's tool, for example "Pydantic" for API-2) or **not applicable** (with a reason). `AGENTS.md` links it under "Rules". |
| **Gate 4** (checks) | Each adopted rule gets the strongest check available: a compiler or linter setting, a test, a CI step, the unslop scan (section 9), or, if nothing mechanical exists, a review item. The Gate 4 report lists which rules are enforced by what. |
| **Every task** | Builders follow the rules; the Checker runs the scan with the other checks; the Reviewer checks the diff against the adopted rules and cites rule IDs. |
| **Any time** | `/unslop:audit` reports violations in a path or area without changing anything. `/unslop:rules` shows or re-tailors the project's copy. |

**Enforced by** in the tables below says how each rule is normally checked: `compiler`, `lint`, `test`, `CI`, `scan` (the zero-dependency scanner in section 9 finds likely violations) or `review` (a person or the Reviewer agent). Prefer a mechanical check; `review` is the fallback.

## 2. Backend architecture (BE)
| ID | Rule | Enforced by |
|---|---|---|
| BE-1 | **Layered separation.** HTTP routing, business logic (services) and data access (repositories) live in separate modules. Controllers parse input, call one service, shape the response; they never query the database or hold business rules. | lint (import boundaries), review |
| BE-2 | **Design for failure.** Every outbound call (HTTP, database, queue, third-party SDK) has an explicit timeout (for example `AbortController`/`AbortSignal.timeout`) and handles non-2xx and error responses explicitly. | scan, test |
| BE-3 | **Idempotency keys.** State-changing operations that may be retried (payments, orders, webhooks, jobs) accept and store an idempotency key, so a retry never executes twice. | test |
| BE-4 | **Bounded retries.** Retries use exponential backoff with jitter and a hard cap, and only for errors that are safe to retry. | review, test |
| BE-5 | **No N+1 queries.** No database query inside a loop; use joins, batch loaders or eager loading. | scan, test (query-count assertion) |
| BE-6 | **No `SELECT *` in application code.** Fetch only the columns needed. | scan |
| BE-7 | **Mandatory pagination.** Every list endpoint and list query has a maximum page size (cursor or offset), enforced on the server. | scan, test |
| BE-8 | **Transactions for multi-step writes.** Related writes happen in one transaction, so a mid-flight error leaves no partial state. | test, review |
| BE-9 | **Structured logs.** JSON logs with a request or correlation ID, latency and error code; no bare `console.log`/`print` in application code. | scan, lint |
| BE-10 | **Heavy work off the request path.** Email, PDF generation, image processing and other slow work run in a background queue, not inside an HTTP request. | review |

## 3. APIs and data contracts (API)
| ID | Rule | Enforced by |
|---|---|---|
| API-1 | **One source of truth for contracts.** Client types and SDKs are generated from the schema (OpenAPI, GraphQL, tRPC, protobuf), never hand-copied. | CI (generated files up to date) |
| API-2 | **Validate at the boundary.** Every request body, query parameter, header and webhook payload is parsed at runtime with a strict schema (Zod, Valibot, Pydantic or equivalent). | test, review |
| API-3 | **Honest status codes, one error envelope.** Never a `200 OK` carrying an error object; errors use the correct HTTP status and one machine-readable shape (for example RFC 9457 Problem Details). | scan, test |
| API-4 | **No client waterfalls.** Data a screen needs together is aggregated on the server or fetched in parallel, not by chained sequential requests. | review |
| API-5 | **Versioned public endpoints.** Public APIs carry a version (`/v1/` or a header); breaking changes get a new version. | review, contract test |
| API-6 | **Unknown input fields are rejected or stripped,** so a request cannot set fields it should not (mass assignment). | test |
| API-7 | **Responses go through explicit DTOs.** Database models are never serialised directly; internal fields (hashes, flags, tenant IDs) cannot leak. | test, review |
| API-8 | **Dates and money.** Timestamps are ISO 8601 in UTC, never local time zones; money is an integer in minor units (cents, paise) with a currency code; never floating point. | scan, review, test |
| API-9 | **Payload size limits** on JSON bodies and uploads, at the gateway or router. | test, config review |
| API-10 | **Contract tests for failure responses.** Each endpoint has tests for 400, 401, 403, 404 and 429 as well as success. | test |

## 4. Code writing (CODE)
| ID | Rule | Enforced by |
|---|---|---|
| CODE-1 | **Maximum compiler strictness.** For TypeScript: `strict: true` and `noUncheckedIndexedAccess: true`, never loosened; no explicit `any`, no `@ts-ignore`/`@ts-nocheck`. Other languages: the strictest type-check mode available. | compiler, lint, scan |
| CODE-2 | **No premature abstraction.** Prefer clear, flat, domain-specific functions over generic wrappers, factories and base classes with one user. | review |
| CODE-3 | **Side effects at the edges.** Network, filesystem, clock and randomness are passed in or wrapped, so business rules are tested without heavy mocking. | review |
| CODE-4 | **Repository AI rules exist.** `AGENTS.md` documents folder structure, naming and banned patterns, and links `code_rules.md`. | drift check |
| CODE-5 | **Fail fast on configuration.** All required environment variables are validated at startup; the process exits with a clear message if any is missing or malformed. | test |
| CODE-6 | **Explicit return types on exported functions,** so a public signature cannot change by inference. | lint |
| CODE-7 | **No magic strings or numbers.** Use named constants, enums or `as const` objects. | lint, review |
| CODE-8 | **Shallow functions.** Guard clauses and early returns instead of deep `if`/`else` nesting. | lint (complexity, depth) |
| CODE-9 | **Failure-mode tests first.** Tests cover null and empty input, boundary values, timeouts and 4xx and 5xx error paths, not just the happy path. | review of the eval list |
| CODE-10 | **Delete dead code.** No unused exports, commented-out blocks or orphan files (Knip, ESLint or the stack's equivalent). | lint, CI |

## 5. UI and design (UI)
Applies only if the project has a user interface.

| ID | Rule | Enforced by |
|---|---|---|
| UI-1 | **Design tokens only.** Colours, spacing, type and radii come from tokens or component primitives; no arbitrary inline values. The tokens and the design guardrails are in `documentation/design-system/` (`15`). | scan, lint |
| UI-2 | **Every async state is designed:** loading (skeletons), empty, error, and disabled or submitting, for every view. | review, screen capture (`11`) |
| UI-3 | **Semantic HTML.** `<button>`, `<a>`, `<nav>`, `<main>`, `<form>`, not clickable `<div>`s. | scan, lint (`jsx-a11y`) |
| UI-4 | **Keyboard and focus.** Focus is trapped in modals and drawers and restored on close; focus rings are visible. | test (E2E), review |
| UI-5 | **Contrast.** WCAG AA for text, icons and controls, in light and dark modes. | test (`axe-core`) |
| UI-6 | **Server state through a data library** (TanStack Query, SWR or equivalent) for caching, deduplication and retries; no raw `useEffect` fetching. | scan, lint |
| UI-7 | **Debounce high-frequency input** (search, resize, scroll) so it cannot flood renders or the API. | review |
| UI-8 | **Media and bundles.** Below-the-fold images are lazy-loaded with explicit width and height; heavy routes are code-split. | lint, CI (bundle budget) |
| UI-9 | **No business logic in components.** Calculations and formatting live in pure functions or hooks. | review |
| UI-10 | **Automated accessibility checks:** a lint plugin during development and `axe-core` assertions in component or E2E tests. | CI |

## 6. Security (SEC)
These sit beside the project's own guardrails (`04`); where they overlap, the guardrail wins.

| ID | Rule | Enforced by |
|---|---|---|
| SEC-1 | **Central authentication and authorisation** in shared middleware, not repeated per route. Every new route has a test that it rejects unauthenticated and unauthorised calls. | test |
| SEC-2 | **Default-deny data access.** Row-level security where the database supports it; the application connects with a least-privilege role. | test, review |
| SEC-3 | **Parameterised queries only.** User input is never concatenated into SQL, NoSQL or shell commands. | scan, lint |
| SEC-4 | **Secrets stay on the server.** No private key, signing secret or service-role token in client code or under a public prefix (`NEXT_PUBLIC_`, `VITE_`, `EXPO_PUBLIC_`, `REACT_APP_`). | scan, secret scan |
| SEC-5 | **Sanitise rendered user content.** User HTML or Markdown is escaped or sanitised (for example DOMPurify) before rendering. | scan, test |
| SEC-6 | **Security headers:** a Content-Security-Policy, HSTS, `X-Content-Type-Options: nosniff`, and CORS limited to known origins. | test |
| SEC-7 | **Rate limits** on login, password reset, OTP and expensive endpoints, per IP and per user. | test |
| SEC-8 | **Session cookies** are `HttpOnly`, `Secure` and `SameSite=Lax` or `Strict`. | scan, test |
| SEC-9 | **File uploads** are checked by content (magic bytes), never by extension alone, size-capped, and stored outside the executable web root. | scan, test |
| SEC-10 | **Every new dependency is vetted** before merge: it exists, is maintained, is the package you meant, and is not typosquatted. AI agents invent (hallucinate) package names. | review (PR template line), CI audit |

## 7. CI/CD and repository hygiene (CI)
These extend the branch and CI rules in `06`.

| ID | Rule | Enforced by |
|---|---|---|
| CI-1 | **Merges are gated** on type-check, lint, accessibility lint (for UI), format, unit tests and a production build. | host settings (`06`, section 6) |
| CI-2 | **Secret scanning** before commit and in CI (Gitleaks, TruffleHog or equivalent). | CI |
| CI-3 | **Dependency audit** in CI, failing on critical and high vulnerabilities (`npm audit`, Dependabot, Snyk or equivalent). | CI |
| CI-4 | **Frozen lockfile installs** in CI and deploys (`npm ci`, `pnpm install --frozen-lockfile`). | scan |
| CI-5 | **Backward-compatible migrations** (expand, migrate, contract), so a rollback never breaks the live schema. | review, migration test |
| CI-6 | **Preview environments** per pull request where the host supports it. | host settings |
| CI-7 | **Small, reviewable diffs.** One task per pull request; large AI-generated diffs are split before review. | branch-policy check, review |
| CI-8 | **E2E smoke tests** on critical paths (sign-in, payment, core create/read/update/delete) for every release candidate. | CI |
| CI-9 | **Performance budgets.** CI warns or fails when bundle size or a key timing grows past its budget. | CI |
| CI-10 | **Reproducible, reversible deploys.** Immutable tagged artefacts, a written rollback, and post-deploy health checks. | release checklist (`06`, section 7) |

## 8. Exceptions
- A rule is waived **for the whole project** only by an ADR, which `code_rules.md` cites.
- A rule is waived **for one line** with a comment on that line or the line above: `unslop-allow BE-6: reporting view needs every column`. The reason is required; the scan reports an allow comment without one as a finding.
- An agent never adds an allow comment to make a check pass. It reports the finding; the owner decides (`07`, section 2).

## 9. The unslop scan (`tools/checks/unslop-scan.mjs`)
Copied at Gate 4 from the kit's `scripts/unslop-scan.mjs`, with its test. Zero dependencies. It reads source files and reports **likely** violations of the rules marked `scan`, as `path:line RULE message`, and exits 1 if it finds any.

```bash
node tools/checks/unslop-scan.mjs --root . --config tools/checks/unslop-config.json
```

`unslop-config.json` (optional):
```json
{ "exclude": ["generated/", "legacy/"], "disabled": { "UI-1": "no UI in this project" } }
```
- Every disabled rule needs a reason; the scan refuses a config without one.
- It skips `node_modules`, build output, `.git` and vendored folders. Test files are skipped for rules that only matter in application code.
- It is pattern matching, not analysis: it misses violations and can flag correct code. A false positive is handled with an allow comment and its reason, or by improving the pattern in the kit; never by deleting the check.
- Run it in CI with the other checks, and in `/unslop:audit`.

## 10. Review checklist
The Reviewer and `/unslop:audit` read the diff or path against the adopted rules and report each finding as: file, line, rule ID, why it breaks the rule, and **blocking** or **minor**. **Every confirmed violation of an adopted rule blocks the merge** and is refactored before it lands; the only other ways through are an ADR waiver or a reasoned allow comment the owner accepts (section 8). A scan hit that turns out not to break the rule is a false positive, not a violation. **Minor** is only for review notes that are not rule violations. Report only what a file shows; say which rules could not be judged from the code (for example host settings).

## 11. Don'ts at a glance
The short form Builders keep open while they work. Each line names the rule that carries the detail. Design rules are in `15`, section 9.

**Backend and database:** no business logic or queries in route handlers (BE-1) · no `SELECT *` (BE-6) · no queries inside loops (BE-5) · no unbounded lists (BE-7) · no outbound call without a timeout and capped retries (BE-2, BE-4) · no non-idempotent payments, webhooks or orders (BE-3) · no multi-step writes outside a transaction (BE-8) · no heavy work on the request path (BE-10) · no bare `console.log` (BE-9).

**APIs and contracts:** no hand-copied types across client and server (API-1) · no unvalidated payloads (API-2) · no database models in responses (API-7) · no `200 OK` carrying an error (API-3) · no client waterfalls (API-4) · no floats for money or local time zones for timestamps (API-8) · no unbounded bodies or uploads (API-9).

**Code:** no `any`, `@ts-ignore` or loosened tsconfig (CODE-1) · no premature abstraction (CODE-2) · no side effects in business logic (CODE-3) · no magic values or dead code (CODE-7, CODE-10) · no happy-path-only tests (CODE-9) · no silent start with bad configuration (CODE-5).

**Security:** no per-route auth checks (SEC-1) · no secrets in client bundles (SEC-4) · no string-built queries or commands (SEC-3) · no unsanitised user HTML or Markdown (SEC-5) · no open-by-default tables (SEC-2) · no cookies without `HttpOnly`, `Secure` and `SameSite` (SEC-8) · no upload checks by extension (SEC-9) · no unvetted or invented packages (SEC-10).

**UI and visual design:** no centred-everything layouts (GRD-1) · no default three-column grids or nested bordered cards (HIE-3) · no hero gradients, glows or coloured shadows (SRF-3) · no blur on reading surfaces (SRF-5) · no mismatched nested radii (RAD-1) · no pure black in dark mode (SRF-6) · no stray greys or spacing (SPC-1, TYP-5, TOK-1) · no emoji icons (ICN-1) · no competing primary buttons (HIE-1).

**Typography and copy:** no more than two families (TYP-6) · no thin body text, mobile inputs under 16px, justified text or all-caps sentences (TYP-7) · no untabulated numbers (TYP-4) · no buzzwords or filler subheadings (CNT-1) · no vague labels (FRM-3) · no robotic or blaming errors (CNT-1) · no silent truncation of critical text (CNT-2).

**Responsive and interaction:** no `100vh` (RSP-4) · no sideways page scroll (RSP-5) · no `useEffect` fetching (UI-6) · no missing loading, empty, error or submitting states (UI-2, FRM-4) · no layout animation, linear easing or transitions over 300ms (MOT-1 to MOT-3) · no broken native behaviour (INT-2, UI-3) · no wiped forms or validation while typing (FRM-2) · no unguarded destructive actions (FBK-1) · no workflows in modals, hidden desktop navigation or stacked pop-ups (HIE-5).

**Scroll, pointer and zoom:** no scroll-jacking, scroll bleed, covered anchors or infinite traps (SCR-1 to SCR-4) · no hover styles on touch, instant hover menus or gesture-only actions (PTR-1, PTR-2, GES-1) · no centre-only zoom, unbounded pan, trapped page scroll or disabled browser zoom (ZOM-1 to ZOM-4).

**Conversion and speed:** no vague headline or competing actions (CVR-1) · no invented proof or promises (CVR-2) · no unneeded fields (CVR-3) · no pages past the Core Web Vitals limits (PRF-2).

**CI and repository:** no merge without passing gates (CI-1) · no commits without secret scanning and dependency audits (CI-2, CI-3) · no installs without a frozen lockfile (CI-4) · no migrations that break rollback (CI-5) · no huge unreviewed AI diffs (CI-7).
