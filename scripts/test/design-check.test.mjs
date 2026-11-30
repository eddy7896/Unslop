// Run from the kit root: node --test scripts/test/design-check.test.mjs
// Each checked design rule is shown failing on bad tokens or code and passing on the sample (05, section 8).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { check, contrast, css, run, scan } from '../design-check.mjs';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = join(KIT, 'scripts', 'design-check.mjs');
const SAMPLE = join(KIT, 'design-template');
const sample = () => JSON.parse(readFileSync(join(SAMPLE, 'tokens.json'), 'utf8'));
const rules = (tokens) => [...new Set(check(tokens).map((f) => f.rule))].sort();
const only = (mutate) => { const t = sample(); mutate(t); return rules(t); };

test('contrast matches the WCAG formula and composites translucent colours', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
  assert.ok(Math.abs(contrast('rgba(0, 0, 0, 0.5)', '#ffffff') - contrast('#808080', '#ffffff')) < 0.05, '50% black on white is about mid grey');
});

test('the sample tokens meet every checked rule, its generated files are current, and its pages pass the scan', () => {
  assert.deepEqual(check(sample()), []);
  assert.equal(run(SAMPLE).status, 0);
  assert.deepEqual(scan(SAMPLE, sample()), []);
});

test('the hub copy of the design template is identical to the template', () => {
  for (const f of ['tokens.json', 'tokens.css', 'tokens.js', 'artboards/index.html', 'logo/logo-mark.svg', 'logo/logo-full.svg']) {
    assert.equal(readFileSync(join(KIT, 'hub-template', 'design', f), 'utf8'), readFileSync(join(SAMPLE, f), 'utf8'), f);
  }
});

test('SRF-1: a weak pair fails in either theme; core pairs are required; translucent backgrounds are refused', () => {
  const t = sample(); t.color.dark['text-secondary'] = '#3a3f55';
  assert.ok(check(t).some((f) => f.rule === 'SRF-1' && f.path === 'color.dark' && /text-secondary on bg/.test(f.message)));
  assert.deepEqual(only((u) => { u.color.contrast = u.color.contrast.filter((p) => !(p[0] === 'on-primary' && p[1] === 'primary')); }), ['SRF-1']);
  assert.deepEqual(only((u) => { u.color.contrast.push(['text', 'border', 4.5]); }), ['SRF-1']);
});

test('SRF-3, SRF-6 and TYP-5: one accent, no pure black, three text tiers', () => {
  assert.deepEqual(only((t) => { t.color.light.accent = '#0b6e5b'; t.color.dark.accent = '#3fc8a6'; }), ['SRF-3']);
  assert.ok(only((t) => { t.color.dark.bg = '#000000'; }).includes('SRF-6'));
  assert.ok(only((t) => { t.color.dark.bg = '#2a2b33'; }).includes('SRF-6'), 'a canvas lighter than #161616 is not charcoal');
  assert.ok(only((t) => { t.color.light['text-muted'] = '#666666'; t.color.dark['text-muted'] = '#999999'; }).includes('TYP-5'));
  assert.ok(only((t) => { const c = t.color.contrast.find((p) => p[0] === 'text-secondary'); c[2] = 3; }).includes('TYP-5'));
});

test('TYP-1 to TYP-3: sizes, tracking and line heights by role', () => {
  assert.deepEqual(only((t) => { t.type.body.size = 14; t.type.body.line = 21; }), ['TYP-1']);
  assert.deepEqual(only((t) => { t.type.h1.tracking = 0; }), ['TYP-2']);
  assert.deepEqual(only((t) => { t.type.label.tracking = 0; }), ['TYP-2']);
  assert.deepEqual(only((t) => { t.type.h2.line = 32; }), ['TYP-3']);
  assert.deepEqual(only((t) => { t.type.body.line = 20; }), ['TYP-3']);
  assert.deepEqual(only((t) => { delete t.type.small.role; }), ['TYP-3']);
});

test('TYP-6 and TYP-7: one UI family plus mono, no thin body text', () => {
  assert.deepEqual(only((t) => { t.font.family.display = "'Space Grotesk', Inter, sans-serif"; }), ['TYP-6']);
  assert.deepEqual(only((t) => { t.type.body.weight = 300; }), ['TYP-7']);
});

test('RAD-2: exactly four radius tokens within their ranges', () => {
  assert.deepEqual(only((t) => { t.radius.md = 10; }), ['RAD-2']);
  assert.deepEqual(only((t) => { t.radius.xl = 32; }), ['RAD-2']);
});

test('SPC-1 to SPC-4 and GRD-2: grid, proximity, targets, widths and columns', () => {
  assert.deepEqual(only((t) => { t.space['3'] = 20; }), ['SPC-1']);
  assert.deepEqual(only((t) => { t['space-micro']['2'] = 10; }), ['SPC-1']);
  assert.deepEqual(only((t) => { t.size['card-padding'] = 24; }), ['SPC-2']);
  assert.deepEqual(only((t) => { t.size['target-min'] = 40; t.size['control-height'] = 44; }), ['SPC-3']);
  assert.deepEqual(only((t) => { t.size['content-max'] = 1440; t.size['prose-ch'] = 90; }), ['SPC-4']);
  assert.deepEqual(only((t) => { t.grid.mobile.columns = 6; }), ['GRD-2']);
  assert.deepEqual(only((t) => { t.size['focus-ring'] = 1; }), ['A11Y-2']);
});

test('SRF-4, SRF-5 and LAY-1: elevation per theme, blur for chrome only, rising layers', () => {
  assert.deepEqual(only((t) => { t.shadow.light.md = '0 8px 24px rgba(0, 0, 0, 0.1)'; }), ['SRF-4']);
  assert.deepEqual(only((t) => { t.shadow.dark.md = '0 8px 24px rgba(0, 0, 0, 0.6)'; }), ['SRF-4']);
  assert.deepEqual(only((t) => { t.blur.card = 12; }), ['SRF-5']);
  assert.deepEqual(only((t) => { t.layer.modal = 900; }), ['LAY-1']);
});

test('MOT-1: micro and drawer durations have their own ranges', () => {
  assert.deepEqual(only((t) => { t.motion.duration.micro = 120; t.motion.duration.drawer = 320; }), []);
  assert.deepEqual(only((t) => { t.motion.duration.micro = 200; }), ['MOT-1']);
  assert.deepEqual(only((t) => { t.motion.duration.drawer = 350; }), ['MOT-1']);
});

test('MOT-1 and MOT-2: quick feedback, 150 to 250ms transitions, no linear easing', () => {
  assert.deepEqual(only((t) => { t.motion.duration.instant = 150; t.motion.duration.slow = 400; }), ['MOT-1']);
  assert.deepEqual(only((t) => { t.motion.easing.enter = 'linear'; }), ['MOT-2']);
  assert.deepEqual(only((t) => { delete t.motion.easing.exit; }), ['MOT-2']);
});

test('TOK-2, TOK-3 and TOK-4: generated files, complete themes, fonts', () => {
  assert.ok(only((t) => { delete t.color.dark.info; t.color.light.info = 'blue'; }).includes('TOK-3'));
  assert.deepEqual(only((t) => { t.font.family.sans = 'Inter'; }), ['TOK-4']);
  const dir = mkdtempSync(join(tmpdir(), 'kit-design-'));
  cpSync(join(SAMPLE, 'tokens.json'), join(dir, 'tokens.json'));
  assert.deepEqual(run(dir).findings.map((f) => f.rule), ['TOK-2', 'TOK-2']);
  assert.equal(run(dir, 'build').status, 0);
  assert.equal(run(dir).status, 0);
  writeFileSync(join(dir, 'tokens.css'), readFileSync(join(dir, 'tokens.css'), 'utf8').replace('#4338ca', '#ff0000'));
  assert.equal(run(dir).status, 1, 'a hand edit is caught');
});

test('the generated CSS carries both themes, per-theme elevation, the concentric helper and reduced motion', () => {
  const text = css(sample());
  assert.match(text, /--color-primary: #4338ca;/);
  assert.match(text, /:root\[data-theme="dark"\] \{[\s\S]*--shadow-md: inset 0 1px 0/);
  assert.match(text, /--radius-inner-card: max\(0px, calc\(var\(--radius-md\) - var\(--size-card-padding\)\)\);/);
  assert.match(text, /--size-prose: 68ch;/);
  assert.match(text, /--space-micro-2: 12px;/);
  assert.match(text, /prefers-reduced-motion: reduce\)[\s\S]*--motion-move: 0;/);
});

test('the code scan flags each pattern once, honours a reasoned allow, and skips kit pages', () => {
  const root = mkdtempSync(join(tmpdir(), 'kit-dscan-'));
  mkdirSync(join(root, 'src'));
  mkdirSync(join(root, 'hub'));
  writeFileSync(join(root, 'src', 'app.css'), [
    '.a { padding: 10px 16px; }',
    '.b { border-radius: 10px; }',
    '.c { height: 100vh; }',
    '.d { transition: transform 200ms linear; }',
    '.e { transition: width 200ms ease-out; }',
    '.f { background: linear-gradient(red, blue); }',
    '.ok { padding: 8px 16px; border-radius: 16px; height: 100dvh; transition: transform 200ms ease-out; }',
    '/* unslop-allow RSP-4: legacy embed that sets its own height */',
    '.g { height: 100vh; }',
    '.h { margin: 6px; } /* unslop-allow SPC-1 */',
    '.i { transition: opacity 400ms ease-out; }',
    '.j { box-shadow: 0 0 24px rgba(139, 92, 246, 0.6); }',
    '.k { text-align: justify; }',
    '.spin { animation: spin 1s linear infinite; box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.1); }',
  ].join('\n'));
  writeFileSync(join(root, 'src', 'Form.tsx'), [
    'export const F = () => <button type="submit">Submit</button>;',
    'export const G = () => <button>Save changes</button>;',
    'export const H = () => <h1>🚀 Ship faster</h1>;',
    'export const I = () => <p>Supercharge your workflow</p>;',
    'export const J = () => <a onClick={open}>Pricing</a>;',
    'export const K = () => <input type="password" onPaste={(e) => e.preventDefault()} />;',
    'export const L = () => <a href="/docs">Read the setup guide</a>;',
    'export const M = () => <meta name="viewport" content="width=device-width, maximum-scale=1" />;',
    'import Lenis from "lenis";',
    'export const N = () => <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=10" />;',
  ].join('\n'));
  writeFileSync(join(root, 'hub', 'index.html'), '<style>.x{padding:10px}</style>');
  const found = scan(root, sample()).map((f) => `${f.rule} ${f.path}`).sort();
  assert.deepEqual(found, ['SPC-1 src/app.css:1', 'RAD-2 src/app.css:2', 'RSP-4 src/app.css:3', 'MOT-2 src/app.css:4', 'MOT-3 src/app.css:5', 'SRF-3 src/app.css:6', 'ALLOW src/app.css:10', 'FRM-3 src/Form.tsx:1', 'MOT-1 src/app.css:11', 'SRF-3 src/app.css:12', 'TYP-7 src/app.css:13', 'ICN-1 src/Form.tsx:3', 'CNT-1 src/Form.tsx:4', 'INT-2 src/Form.tsx:5', 'INT-2 src/Form.tsx:6', 'ZOM-4 src/Form.tsx:8', 'SCR-1 src/Form.tsx:9'].sort());
});

test('the command line exits 0, 1 or 2', () => {
  const cli = (...args) => spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
  assert.equal(cli('--dir', SAMPLE).status, 0);
  assert.equal(cli('scan', '--root', SAMPLE, '--dir', SAMPLE).status, 0);
  const dir = mkdtempSync(join(tmpdir(), 'kit-design-'));
  assert.equal(cli('--dir', dir).status, 2);
  const t = sample(); t.type.body.size = 12; t.type.body.line = 18;
  writeFileSync(join(dir, 'tokens.json'), JSON.stringify(t));
  cli('build', '--dir', dir);
  const r = cli('--dir', dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /TYP-1/);
  assert.ok(existsSync(join(dir, 'tokens.js')));
});
