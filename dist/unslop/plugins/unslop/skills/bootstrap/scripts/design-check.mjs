#!/usr/bin/env node
// Design check: proves the design tokens meet the design guardrails in 15-design-system.md, and builds the
// generated token files from the one source, tokens.json. Zero dependencies.
// Usage: node tools/checks/design-check.mjs [check|build] [--dir documentation/design-system] [--json]
//   check (default)  report every guardrail the tokens break; also fails if tokens.css or tokens.js is stale
//   build            write tokens.css and tokens.js from tokens.json
// Exit codes: 0 clean, 1 findings, 2 missing or unreadable tokens.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const GENERIC = /\b(serif|sans-serif|monospace|system-ui|ui-sans-serif|ui-serif|ui-monospace|cursive)\b/;
const REQUIRED_PAIRS = [['text', 'bg'], ['text-muted', 'bg'], ['text', 'surface'], ['on-primary', 'primary']];
export const DEFAULT_LIMITS = { minBody: 16, minText: 12, minLineRatio: 1.2, targetMin: 44, focusMin: 2, maxMotion: 400, grid: 4 };

export function luminance(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const kebab = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^A-Za-z0-9]+/g, '-').toLowerCase();

// Every guardrail the tokens break, as { rule, path, message }.
export function check(tokens) {
  const out = [];
  const add = (rule, path, message) => out.push({ rule, path, message });
  const L = { ...DEFAULT_LIMITS, ...(tokens.limits || {}) };
  for (const group of ['meta', 'color', 'font', 'type', 'space', 'radius', 'size', 'motion']) if (!tokens[group]) add('DS-8', group, `the "${group}" group is missing`);
  const color = tokens.color || {};
  const themes = Object.keys(color).filter((k) => k !== 'contrast');
  if (!color.light) add('DS-8', 'color.light', 'a light theme is required');
  for (const t of themes) for (const [name, value] of Object.entries(color[t])) if (!HEX.test(value)) add('DS-8', `color.${t}.${name}`, `"${value}" is not a hex colour`);
  const names = (t) => Object.keys(color[t] || {}).sort().join(',');
  for (const t of themes) if (t !== 'light' && names(t) !== names('light')) add('DS-8', `color.${t}`, `theme "${t}" must define exactly the same colour names as "light"`);
  const pairs = color.contrast || [];
  for (const [fg, bg] of REQUIRED_PAIRS) if (color.light?.[fg] && color.light?.[bg] && !pairs.some((p) => p[0] === fg && p[1] === bg)) add('DS-2', 'color.contrast', `the pair ${fg} on ${bg} must be listed`);
  for (const [fg, bg, min = 4.5] of pairs) {
    if (min < 3) add('DS-2', 'color.contrast', `${fg} on ${bg}: a minimum below 3 is not allowed`);
    for (const t of themes) {
      const a = color[t]?.[fg]; const b = color[t]?.[bg];
      if (!a || !b) { add('DS-2', `color.${t}`, `${fg} on ${bg}: colour not defined`); continue; }
      if (!HEX.test(a) || !HEX.test(b)) continue;
      const r = contrast(a, b);
      if (r < min) add('DS-2', `color.${t}`, `${fg} on ${bg} is ${r.toFixed(2)}:1, below ${min}:1`);
    }
  }
  for (const [name, family] of Object.entries(tokens.font?.family || {})) if (!GENERIC.test(family)) add('DS-11', `font.family.${name}`, 'needs a generic fallback such as sans-serif at the end');
  for (const [name, s] of Object.entries(tokens.type || {})) {
    if (!(s.size > 0)) { add('DS-3', `type.${name}`, 'size is missing'); continue; }
    if (s.size < L.minText) add('DS-3', `type.${name}`, `${s.size}px is below the ${L.minText}px floor`);
    if (s.line && s.line < s.size * L.minLineRatio) add('DS-3', `type.${name}`, `line height ${s.line}px is below ${L.minLineRatio} times the size`);
    if (s.family && !tokens.font?.family?.[s.family]) add('DS-11', `type.${name}`, `family "${s.family}" is not in font.family`);
  }
  if (tokens.type && !tokens.type.body) add('DS-3', 'type.body', 'a body style is required');
  else if (tokens.type?.body?.size < L.minBody) add('DS-3', 'type.body', `body text ${tokens.type.body.size}px is below ${L.minBody}px`);
  for (const [name, v] of Object.entries(tokens.space || {})) if (v % L.grid !== 0 && v !== 2) add('DS-9', `space.${name}`, `${v}px is off the ${L.grid}px grid`);
  if (tokens.size) {
    if (!(tokens.size['target-min'] >= L.targetMin)) add('DS-4', 'size.target-min', `tap targets must be at least ${L.targetMin}px`);
    if (!(tokens.size['focus-ring'] >= L.focusMin)) add('DS-5', 'size.focus-ring', `the focus ring must be at least ${L.focusMin}px`);
  }
  for (const [name, v] of Object.entries(tokens.motion?.duration || {})) if (v > L.maxMotion) add('DS-7', `motion.duration.${name}`, `${v}ms is longer than ${L.maxMotion}ms`);
  return out;
}

// The generated files. Never edit them by hand (DS-12).
export function css(tokens) {
  const color = tokens.color || {};
  const vars = (obj, prefix, unit = '') => Object.entries(obj || {}).map(([k, v]) => `  --${prefix}-${kebab(k)}: ${v}${typeof v === 'number' && unit ? unit : ''};`);
  const colours = (t) => Object.entries(color[t] || {}).map(([k, v]) => `  --color-${kebab(k)}: ${v};`);
  const type = Object.entries(tokens.type || {}).flatMap(([k, s]) => [
    `  --type-${kebab(k)}-size: ${s.size}px;`,
    ...(s.line ? [`  --type-${kebab(k)}-line: ${s.line}px;`] : []),
    ...(s.weight ? [`  --type-${kebab(k)}-weight: ${s.weight};`] : []),
    ...(s.family ? [`  --type-${kebab(k)}-family: var(--font-${kebab(s.family)});`] : []),
    ...(s.tracking != null ? [`  --type-${kebab(k)}-tracking: ${s.tracking}em;`] : []),
  ]);
  const root = [
    ...colours('light'),
    ...vars(tokens.font?.family, 'font'),
    ...vars(tokens.font?.weight, 'weight'),
    ...type,
    ...vars(tokens.space, 'space', 'px'),
    ...vars(tokens.radius, 'radius', 'px'),
    ...vars(tokens.shadow, 'shadow'),
    ...vars(tokens.size, 'size', 'px'),
    ...vars(tokens.motion?.duration, 'motion', 'ms'),
    ...vars(tokens.motion?.easing, 'ease'),
  ];
  let text = `/* Generated from tokens.json by design-check.mjs build. Do not edit (DS-12). */\n:root {\n  color-scheme: light${color.dark ? ' dark' : ''};\n${root.join('\n')}\n}\n`;
  if (color.dark) {
    const dark = colours('dark').join('\n');
    text += `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n${dark.replace(/^/gm, '  ')}\n  }\n}\n:root[data-theme="dark"] {\n${dark}\n}\n`;
  }
  text += `@media (prefers-reduced-motion: reduce) {\n  :root {\n${Object.keys(tokens.motion?.duration || {}).map((k) => `    --motion-${kebab(k)}: 0ms;`).join('\n')}\n  }\n}\n`;
  return text;
}
export const js = (tokens) => `// Generated from tokens.json by design-check.mjs build. Do not edit (DS-12).\nwindow.UNSLOP_TOKENS = ${JSON.stringify(tokens, null, 2)};\n`;

export function run(dir, mode = 'check') {
  const source = join(dir, 'tokens.json');
  if (!existsSync(source)) return { status: 2, error: `${source} not found` };
  let tokens;
  try { tokens = JSON.parse(readFileSync(source, 'utf8')); } catch (e) { return { status: 2, error: `tokens.json is not valid JSON: ${e.message}` }; }
  const files = { 'tokens.css': css(tokens), 'tokens.js': js(tokens) };
  if (mode === 'build') {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    return { status: 0, built: Object.keys(files) };
  }
  const findings = check(tokens);
  for (const [name, text] of Object.entries(files)) {
    const path = join(dir, name);
    if (!existsSync(path) || readFileSync(path, 'utf8') !== text) findings.push({ rule: 'DS-12', path: name, message: 'out of date with tokens.json; run the build, never edit it by hand' });
  }
  return { status: findings.length ? 1 : 0, findings };
}

function main(argv) {
  const mode = argv.find((a) => a === 'check' || a === 'build') || 'check';
  const i = argv.indexOf('--dir');
  const dir = resolve(i >= 0 ? argv[i + 1] : 'documentation/design-system');
  const r = run(dir, mode);
  if (argv.includes('--json')) process.stdout.write(`${JSON.stringify(r, null, 2)}\n`);
  else if (r.error) process.stderr.write(`design-check: ${r.error}\n`);
  else if (r.built) process.stdout.write(`design-check: wrote ${r.built.join(' and ')}\n`);
  else if (!r.findings.length) process.stdout.write('design-check: tokens meet every checked design guardrail\n');
  else process.stdout.write(`${r.findings.map((f) => `${f.rule}  ${f.path}  ${f.message}`).join('\n')}\ndesign-check: ${r.findings.length} finding(s)\n`);
  process.exit(r.status);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
