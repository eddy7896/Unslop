#!/usr/bin/env node
// Unslop scan: reports likely violations of the rules marked "scan" in 14-unslop-rules.md. Zero dependencies.
// Usage: node tools/checks/unslop-scan.mjs [--root .] [--config tools/checks/unslop-config.json] [--json]
// Exit codes: 0 no findings, 1 findings, 2 bad config or arguments.
// Pattern matching, not analysis: it can miss violations and flag correct code. Silence one line with
// a comment on it or the line above: `unslop-allow BE-6: reason`. The reason is required.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'coverage', '.next', '.nuxt', '.svelte-kit', '.turbo', '.cache', '.claude', 'vendor', '.venv', 'venv', '__pycache__', 'target']);
const SELF = /(^|\/)unslop-scan(\.test)?\.mjs$/;
const CODE = /\.(m?[jt]sx?|cjs|py|go|rb|java|kt|php|cs|rs)$/;
const JS = /\.(m?[jt]sx?|cjs|vue|svelte)$/;
const TS = /\.(m?tsx?|cts)$/;
const UI = /\.(jsx|tsx|vue|svelte)$/;
const ENV = /(^|\/)\.env(\.[\w-]+)?$/;
const CI_FILE = /(^|\/)(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.ya?ml|Dockerfile[^/]*|bitbucket-pipelines\.ya?ml)$/;
const TSCONFIG = /(^|\/)tsconfig[\w.-]*\.json$/;
const MONEY = /\b\w*(price|amount|total|cost|balance|fee|subtotal)\w*/i;
const CLI_DIRS = /^(scripts|tools|bin)\//;
const isTest = (p) => /(^|\/)(tests?|__tests__|e2e|spec|fixtures?)\//.test(p) || /\.(test|spec)\.[^/]+$/.test(p);
const window = (lines, i, n) => lines.slice(i, i + n).join('\n');
const either = (...res) => ({ test: (p) => res.some((re) => re.test(p)) });
const DB_CALL = /\bawait\s+(?:this\.)?(?:prisma|db|knex|sql|pool|client|repo\w*|\w+Repository|\w+Model)\b[\w.]*\s*[.(`]|\b(?:cursor\.execute|session\.(?:query|execute|get))\s*\(/;

// appOnly: skipped in test files. skip: paths the rule does not apply to.
export const RULES = [
  { id: 'BE-2', files: JS, appOnly: true, message: 'fetch() with no timeout signal nearby; add AbortSignal.timeout() or a shared client with a timeout',
    match: (line, lines, i) => /(^|[^.\w])fetch\s*\(/.test(line) && !/\bsignal\b/.test(window(lines, i, 8)) },
  { id: 'BE-5', files: CODE, appOnly: true, message: 'database call inside a loop (N+1); use a join, a batch query or eager loading',
    match: (line, lines, i) => /(^|[^.\w])(for|while)\s*\(|^\s*for\s+\w+.*\bin\b.*:\s*$|\.forEach\s*\(|\.map\s*\(\s*async\b/.test(line) && DB_CALL.test(window(lines, i + 1, 6)) },
  { id: 'BE-7', files: JS, appOnly: true, message: 'list query with no page size; add take/limit with a server-side maximum',
    match: (line, lines, i) => (/\.findMany\s*\(/.test(line) && !/\b(take|first|last)\s*:/.test(window(lines, i, 10)))
      || (/\.find\(\s*(\{\s*\})?\s*\)/.test(line) && /\b(collection|Model|model|db)\b/.test(line) && !/\.limit\s*\(/.test(window(lines, i, 3))) },
  { id: 'API-3', files: JS, appOnly: true, message: 'error returned with 200 OK; send the matching 4xx or 5xx status in the error envelope',
    match: (line) => /\.status\(\s*200\s*\)[^;]*\berrors?\b/.test(line) || /(^|[^.\w])res\.(json|send)\(\s*\{\s*errors?\s*:/.test(line) },
  { id: 'API-8', files: either(CODE, /\.sql$/), appOnly: true, message: 'money as a floating-point number; store integer minor units (cents, paise) with a currency code',
    match: (line) => (MONEY.test(line) && new RegExp(MONEY.source + '\\s*[:=]\\s*(parseFloat\\(|\\d+\\.\\d+\\b)', 'i').test(line))
      || new RegExp(MONEY.source + '\\s+(float|double( precision)?|real)\\b', 'i').test(line) },
  { id: 'BE-6', files: CODE, appOnly: true, message: 'SELECT * fetches every column; list the columns you need',
    match: (line) => /\bselect\s+\*\s+from\b/i.test(line) },
  { id: 'BE-9', files: JS, appOnly: true, skip: CLI_DIRS, message: 'console logging in application code; use the structured logger',
    match: (line) => /\bconsole\.(log|debug|info)\s*\(/.test(line) },
  { id: 'CODE-1', files: TS, message: 'type check switched off (any or @ts-ignore); type it properly',
    match: (line) => /@ts-(ignore|nocheck)\b/.test(line) || /(:\s*any\b(?!\w)|\bas\s+any\b|<any>)/.test(line) },
  { id: 'CODE-1', files: TSCONFIG, message: 'strict type checking switched off in tsconfig; keep strict and noUncheckedIndexedAccess on',
    match: (line) => /"(strict|noUncheckedIndexedAccess|strictNullChecks|noImplicitAny)"\s*:\s*false/.test(line) },
  { id: 'SEC-3', files: CODE, message: 'query or command built from a string with input in it; use parameters',
    match: (line) => /\b(query|execute|exec|execSync|raw|queryRaw|queryRawUnsafe|executeRaw|executeRawUnsafe)\s*\(\s*`[^`]*\$\{/.test(line)
      || /["'`]\s*(select|insert|update|delete)\b[^"'`]*["'`]\s*\+/i.test(line)
      || /\bexecute\s*\(\s*f["']/.test(line) },
  { id: 'SEC-4', files: { test: (p) => CODE.test(p) || ENV.test(p) }, message: 'secret-looking value under a public client prefix; keep it server-side',
    match: (line) => /\b(NEXT_PUBLIC|VITE|EXPO_PUBLIC|REACT_APP)_[A-Z0-9_]*(SECRET|PRIVATE|SERVICE_ROLE|PASSWORD)/.test(line) },
  { id: 'SEC-8', files: JS, appOnly: true, message: 'cookie set without HttpOnly, Secure and SameSite; set all three on session cookies',
    match: (line, lines, i) => /\b(res\.cookie|cookies\(\)\.set|cookies\.set|setCookie)\s*\(|['"]Set-Cookie['"]/i.test(line)
      && !['httponly', 'secure', 'samesite'].every((f) => window(lines, i, 8).toLowerCase().includes(f)) },
  { id: 'SEC-9', files: CODE, appOnly: true, message: 'upload checked by file name extension; check the content (magic bytes) and cap the size',
    match: (line) => /\b(originalname|originalFilename|filename|file\.name)\b[^\n]*(\.endsWith\s*\(|\bextname\s*\(|\.split\(\s*['"]\.['"]\s*\)\.pop)/.test(line)
      || /\bextname\s*\(\s*\w*\.?(originalname|originalFilename|filename|name)\b/.test(line) },
  { id: 'SEC-5', files: JS, appOnly: true, message: 'renders raw HTML; sanitise it first or render text',
    match: (line) => /dangerouslySetInnerHTML|\.(inner|outer)HTML\s*=|\bv-html\s*=|\{@html\s/.test(line) },
  { id: 'UI-1', files: UI, appOnly: true, message: 'hard-coded colour; use a design token',
    match: (line) => /-\[#[0-9a-fA-F]{3,8}\]/.test(line) || /style=\{\{[^}]*#[0-9a-fA-F]{3,8}\b/.test(line) || /style=["'][^"']*#[0-9a-fA-F]{3,8}\b/.test(line) },
  { id: 'UI-3', files: UI, appOnly: true, message: 'clickable <div>; use <button> or <a>',
    match: (line) => /<div\b[^>]*(\bonClick|@click|\bon:click)\s*=/.test(line) },
  { id: 'UI-6', files: JS, appOnly: true, message: 'data fetched inside useEffect; use the data library (TanStack Query, SWR or equivalent)',
    match: (line, lines, i) => /\buseEffect\s*\(/.test(line) && /(^|[^.\w])fetch\s*\(|\baxios\b/.test(window(lines, i, 8)) },
  { id: 'CI-4', files: CI_FILE, message: 'install without a frozen lockfile; use npm ci or --frozen-lockfile',
    match: (line) => /\bnpm\s+(install|i)\b(?!\s+(-g|--global)\b)/.test(line)
      || (/\bpnpm\s+(install|i)\b/.test(line) && !/--frozen-lockfile/.test(line))
      || (/\byarn\s+install\b/.test(line) && !/--frozen-lockfile|--immutable/.test(line)) },
];
const IDS = new Set(RULES.map((r) => r.id));

export function readConfig(config = {}) {
  const exclude = Array.isArray(config.exclude) ? config.exclude.map(String) : [];
  const disabled = config.disabled || {};
  for (const [id, reason] of Object.entries(disabled)) {
    if (!IDS.has(id)) throw new Error(`disabled rule ${id} is not a scan rule`);
    if (!String(reason || '').trim()) throw new Error(`disabled rule ${id} needs a reason`);
  }
  return { exclude, disabled };
}

function walk(root, dir, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(root, full, out); }
    else if (st.size <= 1_000_000) out.push(relative(root, full).split('\\').join('/'));
  }
  return out;
}

// An allow comment on the line or the line above silences that rule there; without a reason it is a finding itself.
function allowed(lines, i, id) {
  for (const l of [lines[i], lines[i - 1] || '']) {
    const m = l.match(new RegExp(`unslop-allow\\s+${id.replace('-', '\\-')}\\b\\s*(?::\\s*(\\S.*))?`));
    if (m) return Boolean(m[1]);
  }
  return false;
}

export function scan(root, config = {}) {
  const { exclude, disabled } = readConfig(config);
  const findings = [];
  const rules = RULES.filter((r) => !disabled[r.id]);
  for (const path of walk(root, root, [])) {
    if (SELF.test(path) || exclude.some((p) => path.startsWith(p))) continue;
    const applicable = rules.filter((r) => r.files.test(path) && !(r.appOnly && isTest(path)) && !(r.skip && r.skip.test(path)));
    const lines = readFileSync(join(root, path), 'utf8').split('\n');
    lines.forEach((line, i) => {
      const bare = line.match(/unslop-allow\s+([A-Z]+-\d+)\b\s*(:\s*\S)?/);
      if (bare && !bare[2]) findings.push({ path, line: i + 1, rule: 'ALLOW', message: `allow comment for ${bare[1]} has no reason` });
      for (const r of applicable) if (r.match(line, lines, i) && !allowed(lines, i, r.id)) findings.push({ path, line: i + 1, rule: r.id, message: r.message });
    });
  }
  return findings;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const flag = (name) => { const at = argv.indexOf(name); return at >= 0 ? argv[at + 1] : undefined; };
  const root = resolve(flag('--root') || '.');
  const configPath = flag('--config');
  let findings;
  try {
    const config = configPath && existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {};
    findings = scan(root, config);
  } catch (e) {
    console.error(`unslop-scan: ${e.message}`);
    process.exit(2);
  }
  if (argv.includes('--json')) console.log(JSON.stringify({ findings }, null, 2));
  else {
    for (const f of findings) console.log(`${f.path}:${f.line} ${f.rule} ${f.message}`);
    const rules = new Set(findings.map((f) => f.rule)).size;
    console.log(`unslop-scan: ${findings.length} finding${findings.length === 1 ? '' : 's'} across ${rules} rule${rules === 1 ? '' : 's'} (likely violations; see 14-unslop-rules.md)`);
  }
  process.exit(findings.length ? 1 : 0);
}
