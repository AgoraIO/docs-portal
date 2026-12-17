import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { inspectAssets } from './global-assets';

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true });
});

function build(id: string) {
  const root = mkdtempSync(join(tmpdir(), 'global-assets-'));
  roots.push(root);
  const assets = join(root, 'assets');
  mkdirSync(assets);
  mkdirSync(join(root, '__static'));
  const revision = id.repeat(40);
  const name = (stem: string, ext = 'js') => `${stem}-${id.repeat(8)}.${ext}`;
  const read = (file: string) => readFileSync(join(root, file), 'utf8');
  const put = (file: string, value: string) =>
    writeFileSync(join(root, file), value);
  const entry = name('index');
  put(
    'index.html',
    `<script type="module" src="/assets/${entry}"></script>${id}`,
  );
  put('__static/docs-routes.json', '["/en/guide"]');
  put('__static/data.json', JSON.stringify({ version: id }));
  put(
    `assets/${entry}`,
    `import "./${name('shared')}";import("./${name('route')}");const css="/assets/${name('app', 'css')}"`,
  );
  put(`assets/${name('app', 'css')}`, 'body{color:blue}');
  put(`assets/${name('shared')}`, `export const release=\x60${revision}\x60`);
  put(
    `assets/${name('route')}`,
    `import "./${entry}";import("./${name('machine-readable-docs')}")`,
  );
  put(
    `assets/${name('machine-readable-docs')}`,
    `({"./en/guide.mdx":()=>p(()=>import(\x60./${name('guide')}\x60))})`,
  );
  put(`assets/${name('guide')}`, `export default "page ${id}"`);
  put(`assets/${entry}.map`, 'source');
  put(`assets/${name('unreachable')}`, 'orphan');
  return {
    root,
    assets,
    name,
    entry,
    read,
    put,
    inspect: () => inspectAssets(root, revision),
  };
}

describe('Global release handoff', () => {
  it('keeps exact lazy, shared, cyclic and CSS bytes for one release only', () => {
    const a = build('a'),
      b = build('b'),
      c = build('c');
    const before = b.inspect();
    const plan = before.plan(a.inspect().manifest);
    expect(plan.count).toBe(5);
    plan.apply();
    for (const name of [
      a.entry,
      a.name('app', 'css'),
      a.name('route'),
      a.name('shared'),
      a.name('machine-readable-docs'),
    ]) {
      expect(b.read(`assets/${name}`)).toBe(a.read(`assets/${name}`));
    }
    expect(b.read('index.html')).toContain(b.entry);
    expect(b.read('index.html')).not.toContain(a.entry);
    expect(b.read('__static/data.json')).toBe('{"version":"b"}');
    expect(b.inspect().manifest).toEqual(before.manifest);
    expect(JSON.stringify(before.manifest)).not.toMatch(/guide|page|\.js/);
    for (const name of [
      a.name('guide'),
      `${a.entry}.map`,
      a.name('unreachable'),
    ])
      expect(readdirSync(b.assets)).not.toContain(name);
    c.inspect().plan(before.manifest).apply();
    expect(readdirSync(c.assets)).toContain(b.entry);
    expect(readdirSync(c.assets)).not.toContain(a.entry);
    expect(readdirSync(c.assets)).not.toContain(a.name('guide'));
    const rollback = build('a');
    rollback.inspect().plan(before.manifest).apply();
    expect(rollback.read('index.html')).toContain(a.entry);
    expect(rollback.read(`assets/${b.entry}`)).toEqual(
      b.read(`assets/${b.entry}`),
    );
  });
  it.each(['shared', 'route', 'machine-readable-docs', 'index'])(
    'rejects withdrawn text in %s even with matching routes',
    (stem) => {
      const a = build('a'),
        b = build('b');
      const file = `assets/${a.name(stem)}`;
      a.put(file, `${a.read(file)};const deleted="withdrawn"`);
      expect(() => b.inspect().plan(a.inspect().manifest)).toThrow();
      expect(readdirSync(b.assets)).not.toContain(a.entry);
    },
  );
  it('rejects removed routes, bad digests, traversal, symlinks and oversized files', () => {
    const a = build('a'),
      b = build('b'),
      old = a.inspect().manifest;
    b.put('__static/docs-routes.json', '[]');
    expect(() => b.inspect().plan(old)).toThrow();
    b.put('__static/docs-routes.json', a.read('__static/docs-routes.json'));
    expect(() => b.inspect().plan({ ...old, digest: 'bad' })).toThrow();
    expect(() =>
      b.inspect().plan({ ...old, hashes: old.hashes.map(() => '../x.js!') }),
    ).toThrow();
    const link = join(b.assets, b.name('shared'));
    rmSync(link);
    symlinkSync(join(a.assets, a.name('shared')), link);
    expect(() => b.inspect()).toThrow();
    rmSync(link);
    writeFileSync(link, Buffer.alloc(4 * 1024 * 1024 + 1));
    expect(() => b.inspect()).toThrow();
  });
  it('never overwrites a native file or redirects an old URL to new bytes', () => {
    const a = build('a'),
      b = build('b');
    b.put(`assets/${a.entry}`, 'new bytes');
    expect(() => b.inspect().plan(a.inspect().manifest)).toThrow(/Conflicting/);
    expect(b.read(`assets/${a.entry}`)).toBe('new bytes');
    const other = build('a');
    other.put(
      `assets/${a.entry}`,
      `${other.read(`assets/${a.entry}`)};changed()`,
    );
    expect(() => other.inspect().plan(a.inspect().manifest)).toThrow();
  });
});
