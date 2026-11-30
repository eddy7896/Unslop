# 15. Design system and design rules

For any project with a user interface. It turns the brand questions from the interview (`01`, question 20) into a small design system the owner approves on artboards: design tokens, typography, a logo concept, core components and **design guardrails**, which are rules that hold in prose, in checks and in review, the same way the guardrails in `04` and the unslop rules in `14` do.

The design system is documentation, not a design tool. Everything is text (JSON, Markdown, SVG and one HTML page), so it lives in git, goes through pull requests, and is read by every agent. A designer can replace any part of it with their own work; the guardrails and checks stay.

## 1. When it runs
| Moment | What happens |
|---|---|
| Phase 1 (Gate 2) | Propose the **design direction**: personality words, colour mood, one UI typeface (plus a monospace only if code or data needs it) with a rejected alternative, light and dark, the accessibility floor. Draft ADR-0010 (design foundation) as *Proposed*. |
| Phase 2 (Gate 3) | Build the design system in `documentation/design-system/` (section 3) with `/unslop:design`. The owner reviews the artboards on the hub's Design tab before Gate 3 passes. |
| Phase 3 (Gate 4) | Copy `design-check.mjs` into `tools/checks/`, add it to the check commands and CI (`E-DS` in `05`), and show one guardrail failing on a deliberately bad token. |
| Every UI task | Builders use tokens and components only; the Reviewer cites design rule IDs (such as RAD-1 or MOT-3); the Scribe refreshes the boards on the hub when tokens change. |
| A change of mind | A new ADR that supersedes ADR-0010, a version bump in `tokens.json`, and new artboards for the owner to review (section 11). |

Skip the whole file for a project with no user interface, and say so in the brief. A project whose brand is set by a client or a designer still keeps the files, the checks and the guardrails; only the content comes from them.

## 2. The design interview
Ask at most four questions at a time (`07`, section 6), and offer a default for each:
1. **Personality:** three words the product should feel like, and one it must never feel like.
2. **Audience and setting:** who uses it, on what device, in what light (a clinic counter, a phone on a bus, a control room at night).
3. **What exists:** a logo, colours, fonts, a brand guide, a client's rules. Existing brand material wins; never redesign a brand the owner did not ask to change.
4. **References:** two products whose look they like and one they dislike, and why.
5. **Themes:** light, dark or both (default: both, following the system setting).
6. **Accessibility floor:** WCAG 2.2 AA by default; AAA for text if the audience includes low-vision users.
7. **Languages:** right-to-left scripts or long words that affect type and layout (`03`, ADR-0009).
8. **Platforms:** web, iOS, Android, desktop, print; which need generated token files.

Then propose **two or three directions** in one short table (mood, primary colour, typeface, what each suits) with a recommendation. The owner picks one; record it in ADR-0010.

## 3. Files
```
documentation/design-system/
  design-system.md      the written system: direction, colour use, typography, components, voice, the decisions
  guardrails.md         the project's design guardrails (section 9): each adopted, adapted or not applicable, with a reason
  tokens.json           the ONE source of design values (section 4)
  tokens.css            generated from tokens.json; never edited by hand
  tokens.js             generated from tokens.json; read by the artboards
  logo/                 SVG logo concepts and usage variants (section 6)
  artboards/index.html  the reference boards (section 8)
hub/design/             a copy of the folder above, refreshed with the hub
tools/checks/design-check.mjs   proves the guardrails it can, and that generated files are current
```
Say in `design-system.md` which files are design-owned. If a designer owns them, agents propose changes by pull request and never edit them directly.

## 4. Tokens
`tokens.json` holds every design value, grouped:
| Group | Holds | Rules it carries |
|---|---|---|
| `meta` | name, version, status (`proposed`, `approved`), owner, date, personality, promise, the ADR | bump the version on every change |
| `color.light`, `color.dark` | `bg` (the canvas), `surface`, `surface-raised`, `border` (a translucent hairline such as `rgba(0, 0, 0, 0.08)`), `border-strong` (control outlines), `text`, `text-secondary`, `text-tertiary`, `primary` (the one accent) with `primary-hover` and `primary-soft`, `on-*` colours, `success`, `warning`, `danger`, `info`, `focus`; optional `scrim` and `chart-1` ... | SRF-1 to SRF-3, SRF-6, TYP-5; names describe the job, never the hue; both themes have the same names |
| `color.contrast` | every text-on-background pair the UI uses, with its minimum (4.5 for text, 3 for large text, icons, control borders and focus) | SRF-1; computed in both themes, translucent colours composited first |
| `font` | `family` stacks ending in a generic fallback, `weight`, an optional `import` address, the `license` | TOK-4 |
| `type` | named styles, each with a `role` (`heading`, `body` or `label`), size, line height, weight, family, tracking and, for labels, `uppercase` | TYP-1 to TYP-3 |
| `space` | layout spacing on the 8px grid: 8, 16, 24, 32, 48, 64 | SPC-1 |
| `space-micro` | 4, 12 and 20px, only for micro spacing (an icon beside text, a compact badge) | SPC-1 |
| `radius` | exactly four: `sm` 6 to 8, `md` 12 to 16, `lg` 20 to 24, `full` 9999 | RAD-1, RAD-2 |
| `size` | `target-min` (touch, at least 44), `control-height` (mouse, 32 to 36), `focus-ring`, `icon`, `card-padding` (16 to 20), `section-gap` (32 to 64), `content-max` (1200 to 1280), `prose-ch` (60 to 75) | SPC-2 to SPC-4, A11Y-2 |
| `grid` | `desktop` 12 columns with 20 to 24px gutters; `mobile` 4 columns with 16px margins and gutters | GRD-2 |
| `shadow.light`, `shadow.dark` | the same names per theme: two-layer shadows in light; a 1px translucent top highlight in dark | SRF-4 |
| `blur` | `chrome` only (about 16px), for floating bars, toolbars and dialogs | SRF-5 |
| `layer` | stacking order: `dropdown`, `sticky`, `overlay`, `modal`, `toast`, rising | LAY-1 |
| `motion` | `duration`: `instant` under 100ms for press feedback, others 150 to 250ms; `easing`: `enter` (ease-out), `exit` (ease-in), `standard`; never linear | MOT-1, MOT-2 |
| `limits` (optional) | stricter floors than the defaults (`minBody`, `minText`, `targetMin`, `motionMax` ...) | never looser |

`design-check.mjs build` writes `tokens.css` and `tokens.js`. The CSS has the light theme and light shadows on `:root`, the dark colours and dark elevation under `prefers-color-scheme` and `[data-theme="dark"]`, a concentric helper (`--radius-inner-card` = `md` − card padding), the grid, layer, blur and motion variables, and `--motion-move`, which becomes 0 under reduced motion: multiply movement distances by it and keep fades. For native platforms, generate their files from the same JSON in the build and add them to the same "generated, never edited" check.

## 5. Typography
- Propose one **UI typeface** for everything from display headings to labels, plus a monospace only if code or data needs it (TYP-6), with a reason and one rejected alternative. Hierarchy comes from size, weight and tracking, not a second family.
- **Verify, do not guess** (`07`, section 1): name the font's licence and where it comes from. Prefer open licences (SIL OFL) or fonts the company already holds. Mark any licence you could not confirm as **unverified** for the owner.
- Every family ends in a generic fallback (TOK-4), and the product must read well with only the fallback, since fonts can fail to load.
- Build the scale from the body size (16px) with a modest ratio (about 1.2 to 1.33); round to whole pixels; line heights 1.45 to 1.6 for body and 1.1 to 1.2 for headings (TYP-3); tighten display headings and track uppercase labels (TYP-2).
- Check the typeface with the product's languages, numbers (tabular figures for tables) and the longest real words.

## 6. Logo
The agent produces **concepts**, not final brand artwork, and says so.
- Two or three concepts as simple SVG: a **mark** (works at 16px), a **full logo** (mark and wordmark), a **reverse** version for dark backgrounds and a **one-colour** version.
- Geometric, few shapes, no gradients or effects, no clip art, no imitation of another company's mark. Explain the idea behind each in one line.
- The wordmark uses the display font as SVG text; before final use a designer converts it to outlines.
- Record clear space (default: a quarter of the mark's height), minimum sizes (mark 24px, full logo 120px wide) and what never to do (section 9, TOK-6).
- **The owner** checks the name and the logo for trademark conflicts before use. The agent never states that a name or mark is free to use.
- If the owner already has a logo, put their files in `logo/` and only add usage rules.

## 7. Components
Define the core set before screens are built, each with every state (default, hover, focus, active, disabled, loading, error, empty): button (primary, secondary, ghost, danger), text input and its label, hint and error, checkbox, radio and switch, select, status badge, alert, card, tabs, navigation bar, dialog, toast, table row, and empty state. Describe each in `design-system.md`: when to use it, its parts, its tokens, its keyboard behaviour and its accessible name. In code, components live in one package or folder and use tokens only (DS-1, UI-1 in `14`).

## 8. Artboards
`artboards/index.html` is one self-contained page that reads only `tokens.css`, `tokens.js` and `logo/`, so it always matches the tokens. It has seven boards:
| Board | Shows |
|---|---|
| Brand | name, version, status, promise, personality words, the mark |
| Colour | every colour in both themes with its token name; the surface stack and elevation in each theme; every contrast pair with its ratio and a pass or fail in words |
| Typography | each family with its licence; every type style with its role and metrics; the three text tiers, tabular numbers and baseline alignment |
| Layout | spacing, the column grid (a container query), concentric corners, radius, elevation and a motion demo |
| Components | buttons, inputs, a single-column form, checkboxes, badges, alerts, tabs and cards in every state |
| Logo | the logo variants on their backgrounds, clear space, minimum size and the never-do list |
| Sample screen | one real screen of the product built from the system, light and dark side by side, with one primary action and navigation in the thumb zone |

`?board=colour` shows one board alone, and `?theme=dark` forces a theme; the hub's Design tab uses both. Replace the sample screen with the product's most important screen. Add boards for project-specific patterns (a map legend, a chart palette, a receipt) when the product needs them.

**Owner review:** the hub's Design tab lists each board with a Review button (`09`). The design system's `meta.status` becomes `approved` only when the owner has approved every board; record that in ADR-0010.

## 9. Design rules
Copy these tables into `documentation/design-system/guardrails.md` and mark each rule adopted, adapted or not applicable, with a reason. **Check** means `design-check.mjs` proves it from the tokens; **scan** means `design-check.mjs scan` catches likely breaches in code; **review** means the Reviewer checks it against the diff and screenshots. Rules marked *added* go beyond the company's base guidelines; adopt or drop each one deliberately.

### 9.1 Tokens and assets
| ID | Rule | Enforced by |
|---|---|---|
| TOK-1 | **Tokens only.** Colour, type, space, radius, shadow and motion values come from tokens or components; no raw values in product code (UI-1 in `14`). | scan (UI-1, SPC-1, RAD-2), review |
| TOK-2 | **One source.** `tokens.json` is the only source; generated files are never edited by hand and must match it. | check |
| TOK-3 | **Complete themes.** Every theme defines the same colour and shadow names, all valid colours; every group is present. | check |
| TOK-4 | **Fonts with fallbacks and licences.** Every family ends in a generic fallback and is defined; every licence is recorded or marked unverified. | check, review |
| TOK-5 | **States before screens.** A component is used only after all its states are on the Components board. | review |
| TOK-6 | **Logo use.** Only the files in `logo/`, never stretched, recoloured, redrawn or below the minimum size, always with clear space. | review |

### 9.2 Corner radius and concentricity
| ID | Rule | Enforced by |
|---|---|---|
| RAD-1 | **Concentric corners.** A rounded element inside a rounded container uses `inner = outer − padding` (a 20px card with 8px padding holds a 12px button or image); never the same radius inside and out. | review (`--radius-inner-card` helps) |
| RAD-2 | **Four radius tokens only:** `sm` 6 to 8px (inputs, small buttons, badges), `md` 12 to 16px (cards, dropdowns, popovers), `lg` 20 to 24px (modals, sheets, drawers), `full` 9999px (pills, avatars, status dots). | check, scan |

### 9.3 Spacing and layout
| ID | Rule | Enforced by |
|---|---|---|
| SPC-1 | **8pt grid.** Margins, padding and gaps use 8, 16, 24, 32, 48 and 64px; 4, 12 and 20px only for micro spacing such as an icon beside text. | check, scan |
| SPC-2 | **Proximity.** Card padding (16 to 20px) is never larger than the gap between distinct sections (32 to 64px), so related things sit closer than unrelated ones. | check, review |
| SPC-3 | **Targets.** At least 44 by 44px on touch; 32 to 36px tall buttons and inputs with a mouse; at least 8px spacing between controls. | check (tokens), review |
| SPC-4 | **Widths.** Prose is capped at 60 to 75 characters; app containers at 1200 to 1280px. | check (tokens), review |

### 9.4 Grids and alignment
| ID | Rule | Enforced by |
|---|---|---|
| GRD-1 | **Left-aligned by default.** Body copy, forms, tables and card content keep one left reading edge; centre only short hero headlines and empty states. Never centre everything. | review |
| GRD-2 | **Column grids.** 12 columns with 20 to 24px gutters on desktop; 4 columns with 16px margins and gutters on mobile. | check (tokens), review |
| GRD-3 | **Baseline alignment.** Mixed text sizes on one line (a price and "/month") align on the baseline, not the centre. | review |
| GRD-4 | **Optical nudges.** Asymmetric icons (a play triangle) shift 1 to 2px toward their visual weight. | review |

### 9.5 Typography and hierarchy
| ID | Rule | Enforced by |
|---|---|---|
| TYP-1 | **Readable sizes.** Body text at least 16px; nothing under 12px except uppercase labels, which may be 11px. | check |
| TYP-2 | **Tracking by size.** Display headings (32px and up) track −0.02 to −0.03em; uppercase labels of 11 to 12px track +0.02 to +0.04em. | check |
| TYP-3 | **Line heights by role.** 1.1 to 1.2 for headings; 1.45 to 1.6 for body text. | check |
| TYP-4 | **Tabular numbers.** Prices, counters, timestamps and table columns use `font-variant-numeric: tabular-nums`. | review |
| TYP-5 | **Three text tiers only:** primary, secondary and tertiary, set as solid colours (roughly 90%, 60% and 40% of full ink) tuned to pass contrast. Secondary is real text and passes 4.5:1. Tertiary is only for disabled controls and decoration, at 3:1 or more, because text at 40% fails WCAG AA. No other greys. | check |
| TYP-6 | **Two families at most:** one UI typeface plus an optional monospace. No separate display font. | check |
| TYP-7 | **Readable text.** Body weight 400 or more (never 100 to 300); input text at least 16px on mobile so iOS does not zoom; no `text-align: justify`; uppercase only for short labels, never sentences or paragraphs. | check (body weight), scan, review |

### 9.6 Surfaces, colour and depth
| ID | Rule | Enforced by |
|---|---|---|
| SRF-1 | **Contrast.** Every listed pair meets its minimum in every theme (WCAG AA: 4.5:1 text, 3:1 large text, icons, control borders and focus). The core pairs are always listed. | check |
| SRF-2 | **Neutral surface stack.** Canvas, surface and raised layers differ by small steps in lightness (for example `#F5F5F7` canvas, `#FFFFFF` cards), separated by `1px` hairlines of about 8% ink. | check (names), review |
| SRF-3 | **One semantic accent.** One high-contrast accent (`primary`) only for primary actions, active states and focus; other colours carry meaning (success, warning, danger, info). No decorative or hero gradients (purple and indigo hero gradients above all), no neon glows, no heavy coloured shadows. | check (names), scan |
| SRF-4 | **Realistic elevation.** Light: two-layer shadows (a tight 1 to 2px ambient layer and a soft, wide, low-opacity directional layer). Dark: no drop shadows; lighter surfaces and a 1px translucent top highlight (`rgba(255, 255, 255, 0.1)`). | check |
| SRF-5 | **Blur discipline.** `backdrop-filter: blur(16px)` only on floating chrome (sticky bars, toolbars, dialogs), never on reading surfaces. | check (token), review |
| SRF-6 | **No pure black in dark mode.** The dark canvas is charcoal, about as light as `#0A0A0A` to `#161616` (a slight tint is fine), and the accent is slightly desaturated, so edges and elevation stay readable. | check (canvas), review |

### 9.7 Visual hierarchy and information architecture
| ID | Rule | Enforced by |
|---|---|---|
| HIE-1 | **One primary action per view.** One high-contrast primary button per viewport, screen or dialog; competing actions become secondary (outlined or tinted) or tertiary (ghost or text). | review |
| HIE-2 | **Progressive disclosure.** Essential controls up front; advanced filters, secondary settings and destructive actions in drawers, popovers or expandable sections. | review |
| HIE-3 | **Signal over noise.** Layout follows the content's density: no default three-column feature grid, no cards nested inside bordered cards. Separate sections with whitespace and weight before adding dividers. | review |
| HIE-4 | **Clear affordances.** Interactive elements have hover states, a pointer cursor and a visible focus ring; static elements stay quiet. | review |
| HIE-5 | **Right container for the job.** Multi-step workflows get a page, not a modal; desktop navigation stays visible, not hidden in a hamburger menu; nothing pops up on page load, and pop-ups never stack. | review |

### 9.8 Responsive layout
| ID | Rule | Enforced by |
|---|---|---|
| RSP-1 | **Mobile first.** Design the single-column flow at 360 to 390px first, then expand to columns and sidebars. | review, screenshots (`11`) |
| RSP-2 | **Component-level responsiveness.** Reusable cards and widgets use `@container` queries, not window breakpoints. | review |
| RSP-3 | **Thumb zones.** Main mobile navigation and frequent actions sit in the bottom third (tab bars, bottom sheets). | review |
| RSP-4 | **Safe viewports.** `100dvh`, not `100vh`; `env(safe-area-inset-bottom)` on bottom-anchored bars. | scan, review |
| RSP-5 | **No sideways page scroll** from 320px wide up and at 200% text zoom. Wide tables become stacked cards, drop low-priority columns, or scroll inside a clearly marked container with the identifier column pinned. Use logical properties (start, end) if the product has right-to-left languages (`E-RTL` in `05`). | review, screenshots |

### 9.9 Motion and interaction
| ID | Rule | Enforced by |
|---|---|---|
| MOT-1 | **Perceptual speed.** Press feedback shows within 100ms. Micro-interactions last 100 to 150ms, UI state changes 150 to 250ms, full-screen drawers and sheets under 350ms; nothing else runs over 300ms. | check, scan |
| MOT-2 | **Natural easing.** Never linear for UI movement: ease-out for entering, ease-in for exiting. | check, scan |
| MOT-3 | **Cheap and interruptible.** Animate only `transform` and `opacity`, never `width`, `height`, `top`, `left`, `margin`, `padding` or `all`. People can reverse or cancel a transition mid-flight; input is never locked while it runs. | scan, review |
| MOT-4 | **Reduced motion.** Under `prefers-reduced-motion: reduce`, movement becomes a short fade (`--motion-move` is 0); nothing flashes more than three times a second. | check (generated CSS), review |

### 9.10 Forms, async states and microcopy
| ID | Rule | Enforced by |
|---|---|---|
| FRM-1 | **Single-column forms.** Fields sit side by side only when tightly paired (city and postal code, expiry and CVC). | review |
| FRM-2 | **Smart validation.** Validate when a field loses focus, never while the user is still typing; clear the error as soon as the input becomes valid; a failed submit keeps everything the user entered. | review, test |
| FRM-3 | **Action-specific labels.** Verb and noun ("Save changes", "Delete project"), never "OK", "Submit" or "Yes"; links say where they go, never "Click here". | scan, review |
| FRM-4 | **Complete async states.** Loading skeletons, an actionable empty state, an error with retry, and submitting or disabled states for every data view (UI-2 in `14`). | review, screenshots |
| FRM-5 | **Capped choices.** Top-level navigation and tab bars have 5 to 7 items at most, with sensible defaults. | review |

### 9.11 Accessibility and front-end hygiene
These are already unslop rules in `14`; the design system adds two.
| ID | Rule | Enforced by |
|---|---|---|
| A11Y-1 | **Not colour alone.** Status, errors and links also use words, icons or underlines. | review |
| A11Y-2 | **Visible focus.** A focus ring of at least 2px in the `focus` colour; never removed without a visible replacement. | check (token), review |
| | Semantic HTML (UI-3), focus trapped in dialogs and restored on close (UI-4), WCAG AA contrast in both modes (UI-5), server state through a data library, never raw `useEffect` fetching (UI-6). | the unslop scan and tests (`14`) |

### 9.12 Added rules
These were not in the base guidelines; each closes a gap seen in AI-built interfaces.
| ID | Rule | Enforced by |
|---|---|---|
| LAY-1 | **Layer scale.** Stacking uses the `layer` tokens in a fixed order (dropdown, sticky, overlay, modal, toast); no ad-hoc `z-index: 9999`. | check (order), review |
| ICN-1 | **One icon set.** One SVG family, one stroke width, sizes from the `icon` token (16, 20 or 24px); never emoji (🚀, ✨, 🔥) as UI icons; an icon-only button has an accessible name and a tooltip. | scan, review |
| CNT-1 | **Plain, specific copy.** Sentence case; say what the product does, with no buzzwords ("elevate", "supercharge", "seamless", "unleash", "next-generation", "revolutionise", "cutting-edge", "effortless", "empower", "world-class") and no filler subheadings. Errors say what happened and how to fix it, in a human voice: never blame the user ("You entered an invalid...") and never show a raw code ("Error 500") alone. | scan, review |
| CNT-2 | **Locale-aware and never silently cut.** Numbers, currency, dates and times use the viewer's locale; critical text (names, amounts, errors) wraps rather than being truncated, and any truncated text shows in full on hover, focus or in a detail view. | review, test |
| FBK-1 | **Safe destruction.** Destructive actions offer undo, or confirm with the item's name for things that cannot be undone. | review |
| FBK-2 | **Toasts that can be read.** At least 5 seconds, paused on hover and focus, announced to screen readers; never the only place an error that needs action appears. | review |
| LDG-1 | **Calm loading.** Skeletons match the final layout so nothing jumps; spinners appear only after about 300ms; space for media is reserved with `aspect-ratio`. | review |
| INT-1 | **Nothing hover-only.** Information and actions reachable on hover are also reachable by tap and keyboard. | review |
| INT-2 | **Native behaviour intact.** Paste works in password and one-time-code fields; the Back button returns to the previous view; links are real `<a href>` so Cmd or Ctrl-click, middle-click and right-click work; buttons are `<button>` (UI-3 in `14`). | scan, review |
| DAT-1 | **Charts from tokens.** Chart colours come from `chart-*` tokens that pass 3:1 against the surface, series are labelled directly, and no meaning relies on colour alone. | review |
| PRF-1 | **Font budget.** The two families of TYP-6 at most, subset where possible, loaded with `font-display: swap`. | review |

### 9.13 Scrolling and navigation
| ID | Rule | Enforced by |
|---|---|---|
| SCR-1 | **Native scroll physics.** Never scroll-jack: no overriding wheel movement and no JavaScript smooth-scroll libraries. | scan, review |
| SCR-2 | **Contained nested scroll.** Modals, drawers and sidebars that scroll use `overscroll-behavior: contain`, so the page behind does not move. | review |
| SCR-3 | **Clear of sticky headers.** Anchor targets set `scroll-margin-top`, so a fixed bar never covers a heading. | review |
| SCR-4 | **No lost place, no endless trap.** Back restores the scroll position. Where people need the footer or compare items, use "Load more" or pagination, not infinite scroll. | review, test |
| SCR-5 | **Native scroll-driven motion.** Prefer CSS `animation-timeline: scroll()` or `view()` to JavaScript scroll listeners, with content fully usable in browsers that lack it. | review |

### 9.14 Mouse, touch and gestures
| ID | Rule | Enforced by |
|---|---|---|
| PTR-1 | **Distinct pointer states.** `hover`, `active` and `focus-visible` each look different. Hover styles sit inside `@media (hover: hover) and (pointer: fine)`, so touch screens never stick in a hover state. | review |
| PTR-2 | **Hover intent.** Dropdowns and mega-menus that open on hover wait 100 to 150ms or use a safe-triangle area, and also open by click and keyboard (INT-1). | review |
| PTR-3 | **Instant touch.** Controls use `touch-action: manipulation` and show press feedback within 100ms (targets and spacing: SPC-3). | review |
| GES-1 | **Safe gestures.** Every swipe or long-press action also has a visible button or menu. Custom horizontal swipes start away from the 20 to 30px back-gesture zones at the left and right edges. | review, test |

### 9.15 Zoom and pan
For maps, lightboxes, canvases and any page, since ZOM-4 always applies.
| ID | Rule | Enforced by |
|---|---|---|
| ZOM-1 | **Zoom to the focal point.** Zoom is anchored at the cursor or the pinch midpoint, not the centre of the view. | review, test |
| ZOM-2 | **Controls and bounds.** Pinch and wheel zoom come with visible `+`, `-` and "Reset" or "Fit to screen" buttons; panning is clamped so content cannot be lost in empty space. | review |
| ZOM-3 | **No scroll trap.** An embedded canvas or map zooms with Ctrl or Cmd plus scroll on desktop and pans with two fingers on touch, so page scrolling still works. `touch-action: none` applies only to the canvas container. | review |
| ZOM-4 | **Browser zoom stays on.** Never `user-scalable=no` or `maximum-scale=1` in the viewport tag. | scan |

### 9.16 Conversion and page performance
CVR rules apply to landing, pricing and sign-up pages; mark them not applicable elsewhere.
| ID | Rule | Enforced by |
|---|---|---|
| CVR-1 | **Clear in five seconds.** Above the fold, the headline says what the product does, who it is for and the concrete outcome, with one unmistakable primary action (HIE-1) and a real picture of the product. | review |
| CVR-2 | **Honest trust.** Proof (logos, numbers, named quotes) and reassurance ("No credit card required", "Cancel anytime") sit beside the action, and pricing is transparent. Use only claims the owner has confirmed as true and permitted; an agent never invents a logo, number, quote or promise. Missing proof is left out, not filled in. | review |
| CVR-3 | **Minimal friction.** Ask only for fields that are needed; support autofill and, where the product allows, single sign-on and guest use; nothing pops up on load or stacks (HIE-5). | review |
| PRF-2 | **Core Web Vitals.** Largest Contentful Paint under 2.5s, Cumulative Layout Shift under 0.1 (give media explicit dimensions) and Interaction to Next Paint under 200ms. | test (lab and field measurement), review |

**Exceptions** follow `14`, section 8: an ADR, or an `unslop-allow RAD-2: reason` comment on the line in code. Never loosen a limit quietly.

**Earlier IDs.** Kit 0.16 used DS-1 to DS-14. They map to TOK-1, SRF-1, TYP-1, SPC-3, A11Y-2, A11Y-1, MOT-1 and MOT-4, TOK-3, SPC-1, TOK-6, TOK-4, TOK-2, TOK-5 and RSP-5, in that order.

## 10. Checks
- `node tools/checks/design-check.mjs` proves the token rules above (exit 0 clean, 1 findings, 2 missing tokens). It runs in CI as `E-DS` (`05`) and is shown failing on a bad token before it is trusted (`05`, section 8).
- `node tools/checks/design-check.mjs build` after every change to `tokens.json`; commit the generated files with it.
- `node tools/checks/design-check.mjs scan --root <app source>` flags likely breaches in CSS and UI code: off-grid spacing (SPC-1), radii outside the tokens (RAD-2), `100vh` (RSP-4), linear easing (MOT-2), animated layout properties (MOT-3), decorative gradients (SRF-3) and vague action labels (FRM-3), transitions over 300ms (MOT-1), coloured glows (SRF-3), justified text and thin weights (TYP-7), emoji icons (ICN-1), buzzword copy (CNT-1), and blocked paste or links without `href` (INT-2), disabled browser zoom (ZOM-4) and scroll-jacking libraries (SCR-1). Drawer and sheet transitions may run up to 349ms. It skips `hub/` and `documentation/`. It is pattern matching: confirm each finding before acting, and silence a real exception with `unslop-allow <ID>: reason`.
- The unslop scan's UI rules (`14`) catch raw colours, clickable `<div>`s and `useEffect` fetching.
- Before a UI task is done: a screenshot of each changed screen in both themes and at a phone width (`11`), and the Reviewer's design findings answered.

## 11. Changing the design
1. Propose the change with its reason and what it affects (screens, components, the logo).
2. Edit `tokens.json` (bump `meta.version`, set `meta.status` to `proposed`), run the build and the check, refresh the boards on the hub.
3. The owner reviews the changed boards; on approval, a new ADR supersedes ADR-0010 if the direction changed.
4. Never change tokens inside an unrelated task.

## 12. Limits
- The logo is a starting concept drawn as simple SVG, not the work of a brand designer. Treat it that way.
- The agent cannot see fonts it cannot load; it checks licences from their sources and marks the rest unverified.
- The check proves numbers in tokens. Whether the product uses them well is for review and the owner's eye.
- The artboards load web fonts from `font.import` when online; offline they show the fallback stack.
- No Figma or other design-tool file is produced. A Figma connector, if the team has one, can import the tokens; that is outside this kit.
