// Run from the kit root: node --test scripts/test/design-check.test.mjs
// Each checked design guardrail is shown failing on bad tokens and passing on the sample (05, section 8).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { check, contrast, css, run } from '../design-check.mjs';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = join(KIT, 'scripts', 'design-check.mjs');
const SAMPLE = join(KIT, 'design-template');
const sample = () => JSON.parse(readFileSync(join(SAMPLE, 'tokens.json'), 'utf8'));
const rules = (tokens) => check(tokens).map((f) => f.rule);

test('contrast matches the WCAG formula', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
});

test('the sample tokens meet every checked guardrail and its generated files are current', () => {
  assert.deepEqual(check(sample()), []);
  assert.equal(run(SAMPLE).status, 0);
});

test('the hub copy of the design template is identical to the template', () => {
  for (const f of ['tokens.json', 'tokens.css', 'tokens.js', 'artboards/index.html', 'logo/logo-mark.svg', 'logo/logo-full.svg']) {
    assert.equal(readFileSync(join(KIT, 'hub-template', 'design', f), 'utf8'), readFileSync(join(SAMPLE, f), 'utf8'), f);
  }
});

test('DS-2: a pair below its minimum fails in either theme, and the core pairs are required', () => {
  const t = sample(); t.color.dark['text-muted'] = '#3a3f55';
  assert.ok(check(t).some((f) => f.rule === 'DS-2' && f.path === 'color.dark' && /text-muted on bg/.test(f.message)));
  const u = sample(); u.color.contrast = u.color.contrast.filter((p) => !(p[0] === 'on-primary' && p[1] === 'primary'));
  assert.ok(rules(u).includes('DS-2'));
  const v = sample(); v.color.contrast.push(['border', 'bg', 1.2]);
  assert.ok(rules(v).includes('DS-2'), 'a minimum under 3 is refused');
});

test('DS-3: body under 16px, any text under 12px and tight line height fail', () => {
  const t = sample(); t.type.body.size = 14; t.type.caption.size = 10; t.type.h2.line = 24;
  assert.equal(rules(t).filter((r) => r === 'DS-3').length, 3);
});

test('DS-4, DS-5, DS-7 and DS-9: targets, focus ring, motion and the grid', () => {
  const t = sample(); t.size['target-min'] = 32; t.size['focus-ring'] = 1; t.motion.duration.slow = 900; t.space['3'] = 10;
  assert.deepEqual(rules(t).sort(), ['DS-4', 'DS-5', 'DS-7', 'DS-9']);
});

test('DS-8 and DS-11: themes match, colours are hex, fonts have a fallback', () => {
  const t = sample(); delete t.color.dark.accent; t.color.light.info = 'blue'; t.font.family.sans = 'Inter';
  const r = rules(t);
  assert.ok(r.includes('DS-8'));
  assert.ok(r.includes('DS-11'));
});

test('DS-12: generated files must match the source; build fixes them', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kit-design-'));
  cpSync(join(SAMPLE, 'tokens.json'), join(dir, 'tokens.json'));
  assert.deepEqual(run(dir).findings.map((f) => f.rule), ['DS-12', 'DS-12']);
  assert.equal(run(dir, 'build').status, 0);
  assert.equal(run(dir).status, 0);
  writeFileSync(join(dir, 'tokens.css'), readFileSync(join(dir, 'tokens.css'), 'utf8').replace('#4338ca', '#ff0000'));
  assert.equal(run(dir).status, 1, 'a hand edit is caught');
});

test('the generated CSS has both themes, the theme switch and reduced motion', () => {
  const text = css(sample());
  assert.match(text, /--color-primary: #4338ca;/);
  assert.match(text, /prefers-color-scheme: dark\)[\s\S]*:root:not\(\[data-theme="light"\]\)/);
  assert.match(text, /:root\[data-theme="dark"\]/);
  assert.match(text, /prefers-reduced-motion: reduce\)[\s\S]*--motion-slow: 0ms;/);
  assert.match(text, /--type-body-size: 16px;/);
});

test('the command line exits 0, 1 or 2', () => {
  const cli = (...args) => spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
  assert.equal(cli('--dir', SAMPLE).status, 0);
  const dir = mkdtempSync(join(tmpdir(), 'kit-design-'));
  assert.equal(cli('--dir', dir).status, 2);
  const t = sample(); t.type.body.size = 12;
  writeFileSync(join(dir, 'tokens.json'), JSON.stringify(t));
  cli('build', '--dir', dir);
  const r = cli('--dir', dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /DS-3/);
  assert.ok(existsSync(join(dir, 'tokens.js')));
});
