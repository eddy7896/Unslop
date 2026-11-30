// Run from the kit root: node --test scripts/test/unslop-scan.test.mjs
// Each scan rule is shown catching a bad line and passing the corrected one (05, section 8).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RULES, readConfig, scan } from '../unslop-scan.mjs';

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), 'kit-unslop-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
const rulesFound = (files, config) => scan(repo(files), config).map((f) => f.rule).sort();

// [rule, file, bad line, corrected line]
const CASES = [
  ['BE-2', 'src/a.ts', 'const r = await fetch(url);', 'const r = await fetch(url, { signal: AbortSignal.timeout(5000) });'],
  ['BE-5', 'src/orders.ts', 'for (const id of ids) {\n  const o = await db.order.findUnique({ where: { id } });\n}', 'const orders = await db.order.findMany({ where: { id: { in: ids } }, take: 100 });'],
  ['BE-5', 'src/orders.py', 'for oid in ids:\n    rows = cursor.execute("SELECT id FROM orders WHERE id = %s", (oid,))', 'rows = cursor.execute("SELECT id FROM orders WHERE id = ANY(%s)", (ids,))'],
  ['BE-7', 'src/list.ts', 'const users = await prisma.user.findMany({ where: { active: true } });', 'const users = await prisma.user.findMany({ where: { active: true }, take: PAGE_SIZE });'],
  ['API-3', 'src/route.ts', 'return res.status(200).json({ error: "Not found" });', 'return res.status(404).json(problem(404, "Order not found"));'],
  ['API-3', 'src/route2.js', 'res.json({ error: "bad input" });', 'res.status(400).json(problem(400, "Bad input"));'],
  ['API-8', 'src/cart.ts', 'const totalPrice = 19.99;', 'const totalPriceCents = 1999;'],
  ['API-8', 'db/001_orders.sql', '  amount FLOAT NOT NULL,', '  amount_minor BIGINT NOT NULL,'],
  ['SEC-8', 'src/auth.ts', 'res.cookie("sid", token, { maxAge: DAY });', 'res.cookie("sid", token, { httpOnly: true, secure: true, sameSite: "lax", maxAge: DAY });'],
  ['SEC-9', 'src/upload.ts', 'if (!file.originalname.endsWith(".png")) throw new BadRequest();', 'if ((await fileTypeFromBuffer(file.buffer))?.mime !== "image/png") throw new BadRequest();'],
  ['CODE-1', 'tsconfig.json', '    "strict": false,', '    "strict": true,'],
  ['BE-6', 'src/repo.py', 'cur.execute("SELECT * FROM users WHERE id = %s", (uid,))', 'cur.execute("SELECT id, name FROM users WHERE id = %s", (uid,))'],
  ['BE-9', 'src/a.js', 'console.log("user", user);', 'logger.info({ userId: user.id }, "user loaded");'],
  ['CODE-1', 'src/a.ts', 'const x: any = load();', 'const x: Order = load();'],
  ['CODE-1', 'src/b.ts', '// @ts-ignore', '// typed below'],
  ['SEC-3', 'src/a.ts', 'await db.query(`SELECT id FROM t WHERE name = \'${name}\'`);', 'await db.query("SELECT id FROM t WHERE name = $1", [name]);'],
  ['SEC-3', 'src/b.js', 'db.query("DELETE FROM t WHERE id = " + id);', 'db.query("DELETE FROM t WHERE id = ?", [id]);'],
  ['SEC-4', '.env.example', 'NEXT_PUBLIC_STRIPE_SECRET_KEY=', 'STRIPE_SECRET_KEY='],
  ['SEC-5', 'src/a.tsx', '<div dangerouslySetInnerHTML={{ __html: body }} />', '<div>{body}</div>'],
  ['UI-1', 'src/a.tsx', '<p className="text-[#ff0000]">x</p>', '<p className="text-danger">x</p>'],
  ['UI-3', 'src/a.tsx', '<div onClick={save}>Save</div>', '<button onClick={save}>Save</button>'],
  ['UI-6', 'src/a.tsx', 'useEffect(() => {\n  fetch("/api/a", { signal }).then(setA);\n}, []);', 'const { data } = useQuery({ queryKey: ["a"], queryFn: getA });'],
  ['CI-4', '.github/workflows/ci.yml', '      - run: npm install', '      - run: npm ci'],
  ['CI-4', '.github/workflows/b.yml', '      - run: pnpm install', '      - run: pnpm install --frozen-lockfile'],
];

test('every scan rule catches a bad line and passes the corrected one', () => {
  for (const [rule, file, bad, good] of CASES) {
    assert.ok(rulesFound({ [file]: bad }).includes(rule), `${rule} should flag: ${bad}`);
    assert.ok(!rulesFound({ [file]: good }).includes(rule), `${rule} should pass: ${good}`);
  }
  const covered = new Set(CASES.map((c) => c[0]));
  for (const r of RULES) assert.ok(covered.has(r.id), `${r.id} has no test case`);
});

test('findings carry the path and line', () => {
  const [f] = scan(repo({ 'src/a.js': 'const a = 1;\nconsole.log(a);\n' }));
  assert.deepEqual([f.path, f.line, f.rule], ['src/a.js', 2, 'BE-9']);
});

test('test files, CLI scripts, dependencies and build output are skipped where they should be', () => {
  assert.deepEqual(rulesFound({
    'tests/a.test.ts': 'console.log("debug"); fetch(url);',
    'src/a.spec.js': 'console.log(1)',
    'scripts/build.mjs': 'console.log("done")',
    'node_modules/x/index.js': 'console.log(1); db.query("DELETE FROM t WHERE id = " + id);',
    'dist/a.js': 'console.log(1)',
  }), []);
  assert.deepEqual(rulesFound({ 'tests/a.test.ts': 'const x: any = 1;' }), ['CODE-1'], 'strictness applies to tests too');
});

test('an allow comment needs a reason', () => {
  assert.deepEqual(rulesFound({ 'src/a.py': '# unslop-allow BE-6: reporting view needs every column\nq = "SELECT * FROM report_view"' }), []);
  assert.deepEqual(rulesFound({ 'src/a.py': 'q = "SELECT * FROM report_view"  # unslop-allow BE-6: export needs all' }), []);
  assert.deepEqual(rulesFound({ 'src/a.py': '# unslop-allow BE-6\nq = "SELECT * FROM report_view"' }), ['ALLOW', 'BE-6']);
  assert.deepEqual(rulesFound({ 'src/a.py': '# unslop-allow BE-9: wrong rule\nq = "SELECT * FROM report_view"' }), ['BE-6'], 'only the named rule is silenced');
});

test('config: excluded paths and disabled rules, each with a reason', () => {
  assert.deepEqual(rulesFound({ 'legacy/a.js': 'console.log(1)' }, { exclude: ['legacy/'] }), []);
  assert.deepEqual(rulesFound({ 'src/a.tsx': '<div onClick={go}>Go</div>' }, { disabled: { 'UI-3': 'design system wraps this' } }), []);
  assert.throws(() => readConfig({ disabled: { 'UI-3': '' } }), /needs a reason/);
  assert.throws(() => readConfig({ disabled: { 'XX-1': 'x' } }), /not a scan rule/);
});

test('safe look-alikes are not flagged', () => {
  assert.deepEqual(rulesFound({
    'src/a.ts': 'const rows = await sql`SELECT id FROM t WHERE name = ${name}`;\nconst n = count; // many items\nconst y: anything = 1;',
    'src/b.py': 'cur.execute("SELECT COUNT(*) FROM t")',
    'src/c.tsx': '<button onClick={go}>Go</button>\n<p className="text-primary">ok</p>',
    '.github/workflows/ci.yml': '- run: npm install -g pnpm\n- run: yarn install --immutable',
  }), []);
});

test('the command line exits 1 on findings, 0 when clean, 2 on a bad config', () => {
  const cli = resolve(dirname(fileURLToPath(import.meta.url)), '../unslop-scan.mjs');
  const run = (root, ...args) => spawnSync('node', [cli, '--root', root, ...args], { encoding: 'utf8' });
  const bad = run(repo({ 'src/a.js': 'console.log(1)' }));
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /src\/a\.js:1 BE-9/);
  assert.equal(run(repo({ 'src/a.js': 'export const a = 1;' })).status, 0);
  const root = repo({ 'cfg.json': '{"disabled":{"BE-9":""}}' });
  assert.equal(run(root, '--config', join(root, 'cfg.json')).status, 2);
});
