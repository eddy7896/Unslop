# 15. Design system and design guardrails

For any project with a user interface. It turns the brand questions from the interview (`01`, question 20) into a small design system the owner approves on artboards: design tokens, typography, a logo concept, core components and **design guardrails**, which are rules that hold in prose, in checks and in review, the same way the guardrails in `04` and the unslop rules in `14` do.

The design system is documentation, not a design tool. Everything is text (JSON, Markdown, SVG and one HTML page), so it lives in git, goes through pull requests, and is read by every agent. A designer can replace any part of it with their own work; the guardrails and checks stay.

## 1. When it runs
| Moment | What happens |
|---|---|
| Phase 1 (Gate 2) | Propose the **design direction**: personality words, colour mood, one font pairing with a rejected alternative, light and dark, the accessibility floor. Draft ADR-0010 (design foundation) as *Proposed*. |
| Phase 2 (Gate 3) | Build the design system in `documentation/design-system/` (section 3) with `/unslop:design`. The owner reviews the artboards on the hub's Design tab before Gate 3 passes. |
| Phase 3 (Gate 4) | Copy `design-check.mjs` into `tools/checks/`, add it to the check commands and CI (`E-DS` in `05`), and show one guardrail failing on a deliberately bad token. |
| Every UI task | Builders use tokens and components only; the Reviewer cites DS rule IDs; the Scribe refreshes the boards on the hub when tokens change. |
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

Then propose **two or three directions** in one short table (mood, primary colour, font pairing, what each suits) with a recommendation. The owner picks one; record it in ADR-0010.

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
| Group | Holds | Notes |
|---|---|---|
| `meta` | name, version, status (`proposed`, `approved`), owner, date, personality, promise, the ADR | bump the version on every change |
| `color.light`, `color.dark` | named colours: `bg`, `surface`, `surface-raised`, `border`, `border-strong`, `text`, `text-muted`, `primary`, `primary-hover`, `on-primary`, `primary-soft`, `accent`, `success`, `on-success`, `warning`, `danger`, `on-danger`, `info`, `focus` | names describe the job, not the hue; both themes have exactly the same names |
| `color.contrast` | every text-on-background pair the UI uses, with its minimum (4.5 for text, 3 for large text and UI parts) | the check computes each ratio in both themes |
| `font` | `family` stacks with a generic fallback, `weight`, an optional `import` address, the `license` | |
| `type` | named styles (`display`, `h1`, `h2`, `h3`, `body`, `small`, `caption`, `code`): size, line height, weight, family, tracking | sizes in px; body at least 16 |
| `space`, `radius`, `shadow` | the spacing scale on a 4px grid, corner radii, elevation | |
| `size` | `target-min`, `control-height`, `focus-ring`, `icon`, `content-max` | |
| `motion` | `duration` (ms) and `easing` | the generated CSS sets durations to 0 for reduced motion |
| `limits` (optional) | stricter floors than the defaults (`minBody`, `minText`, `targetMin`, `maxMotion` ...) | never looser |

`design-check.mjs build` writes `tokens.css` (CSS variables such as `--color-primary` and `--type-body-size`, with the light theme on `:root`, the dark theme under `prefers-color-scheme` and `[data-theme="dark"]`, and reduced motion) and `tokens.js`. For native platforms, generate their files from the same JSON in the build and add them to the same "generated, never edited" check.

## 5. Typography
- Propose one **pairing** (display and text, plus a monospace if code or numbers matter) with a reason, and one rejected alternative.
- **Verify, do not guess** (`07`, section 1): name the font's licence and where it comes from. Prefer open licences (SIL OFL) or fonts the company already holds. Mark any licence you could not confirm as **unverified** for the owner.
- Every family ends in a generic fallback (DS-11), and the product must read well with only the fallback, since fonts can fail to load.
- Build the scale from the body size (16px) with a modest ratio (about 1.2 to 1.33); round to whole pixels; line heights about 1.5 for body and 1.2 to 1.3 for headings.
- Check the pairing with the product's languages, numbers (tabular figures for tables) and the longest real words.

## 6. Logo
The agent produces **concepts**, not final brand artwork, and says so.
- Two or three concepts as simple SVG: a **mark** (works at 16px), a **full logo** (mark and wordmark), a **reverse** version for dark backgrounds and a **one-colour** version.
- Geometric, few shapes, no gradients or effects, no clip art, no imitation of another company's mark. Explain the idea behind each in one line.
- The wordmark uses the display font as SVG text; before final use a designer converts it to outlines.
- Record clear space (default: a quarter of the mark's height), minimum sizes (mark 24px, full logo 120px wide) and what never to do (section 9, DS-10).
- **The owner** checks the name and the logo for trademark conflicts before use. The agent never states that a name or mark is free to use.
- If the owner already has a logo, put their files in `logo/` and only add usage rules.

## 7. Components
Define the core set before screens are built, each with every state (default, hover, focus, active, disabled, loading, error, empty): button (primary, secondary, ghost, danger), text input and its label, hint and error, checkbox, radio and switch, select, status badge, alert, card, tabs, navigation bar, dialog, toast, table row, and empty state. Describe each in `design-system.md`: when to use it, its parts, its tokens, its keyboard behaviour and its accessible name. In code, components live in one package or folder and use tokens only (DS-1, UI-1 in `14`).

## 8. Artboards
`artboards/index.html` is one self-contained page that reads only `tokens.css`, `tokens.js` and `logo/`, so it always matches the tokens. It has seven boards:
| Board | Shows |
|---|---|
| Brand | name, version, status, promise, personality words, the mark |
| Colour | every colour in both themes with its token name; every contrast pair with its ratio and a pass or fail in words |
| Typography | each family with its licence; every type style with its metrics |
| Layout | spacing, radius, elevation and a motion demo |
| Components | buttons, inputs, checkboxes, badges, alerts, tabs and cards in every state |
| Logo | the logo variants on their backgrounds, clear space, minimum size and the never-do list |
| Sample screen | one real screen of the product built from the system, light and dark side by side |

`?board=colour` shows one board alone, and `?theme=dark` forces a theme; the hub's Design tab uses both. Replace the sample screen with the product's most important screen. Add boards for project-specific patterns (a map legend, a chart palette, a receipt) when the product needs them.

**Owner review:** the hub's Design tab lists each board with a Review button (`09`). The design system's `meta.status` becomes `approved` only when the owner has approved every board; record that in ADR-0010.

## 9. Design guardrails
Copy this table into `documentation/design-system/guardrails.md` and mark each rule adopted, adapted or not applicable, with a reason. **Check** means `design-check.mjs` proves it from the tokens; **scan** means the unslop scan (`14`) catches some breaches in code; **review** means the Reviewer checks it against the diff and screenshots.

| ID | Rule | Enforced by |
|---|---|---|
| DS-1 | **Tokens only.** Colour, type, space, radius, shadow and motion values come from tokens or components; no raw values in product code (extends UI-1). | scan (UI-1), review |
| DS-2 | **Contrast.** Every pair in `color.contrast` meets its minimum in every theme: 4.5:1 for text, 3:1 for large text, icons, borders of controls and focus rings. The core pairs are always listed. | check |
| DS-3 | **Readable type.** Body text at least 16px; nothing under 12px; line height at least 1.2 times the size. | check |
| DS-4 | **Touch targets.** Anything tappable is at least 44 by 44px, with at least 8px between targets. | check (token), review |
| DS-5 | **Visible focus.** A focus ring of at least 2px in the `focus` colour; never removed without a visible replacement. | check (token), review |
| DS-6 | **Not colour alone.** Status and errors also use words or icons; links in text are underlined or otherwise marked. | review |
| DS-7 | **Calm motion.** Durations up to 400ms; no flashing more than three times a second; everything still works with reduced motion. | check, review |
| DS-8 | **Complete themes.** Every theme defines exactly the same colour names, all as valid colours. | check |
| DS-9 | **One spacing grid.** Spacing sits on the 4px grid. | check |
| DS-10 | **Logo use.** Only the files in `logo/`, never stretched, recoloured, redrawn or below the minimum size, always with clear space. | review |
| DS-11 | **Fonts with fallbacks and licences.** Every family ends in a generic fallback, refers to a defined family, and has a recorded licence. | check, review |
| DS-12 | **One source.** `tokens.json` is the only source; generated files are never edited by hand and must match it. | check |
| DS-13 | **States before screens.** A component is used only after all its states are on the Components board. | review |
| DS-14 | **Layout that adapts.** Works from 320px wide to the largest target screen and at 200% text zoom, with no sideways scrolling; uses logical properties (start, end) if the product has right-to-left languages (`E-RTL` in `05`). | review |

**Exceptions** follow `14`, section 8: an ADR or an `unslop-allow DS-n: reason` comment where code is involved; never a quiet change to the limits.

## 10. Checks
- `node tools/checks/design-check.mjs` (exit 0 clean, 1 findings, 2 missing tokens) runs in CI with the other checks (`E-DS` in `05`), and is shown failing on a bad token before it is trusted (`05`, section 8).
- `node tools/checks/design-check.mjs build` after every change to `tokens.json`; commit the generated files with it.
- The unslop scan's UI rules (`14`) catch raw colours and missing labels in code.
- Before a UI task is done: a screenshot of each changed screen in both themes and at a phone width (`11`), and the Reviewer's DS findings answered.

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
