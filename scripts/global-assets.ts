import { hash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MiB = 1024 * 1024;
const fingerprint = /^[\w-][\w.-]{0,180}-[\w-]{8}\.(?:js|css)$/;
const reference =
  /(["'\x60])(\.\/|\/?assets\/)([\w.-]+-[\w-]{8}\.(?:js|css))\1/g;
const release = /^[0-9a-f]{40}$/;

function read(path: string, limit: number) {
  const stat = lstatSync(path);
  if (!stat.isFile() || !stat.size || stat.size > limit) {
    throw new Error('Unsafe or oversized build file');
  }
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
    readFileSync(path),
  );
}

type Manifest = {
  version: 1;
  revision: string;
  hashes: string[];
  digest: string;
};

// Only the current build supplies paths and bytes. The previous build supplies
// eight-character fingerprints in deterministic import order and a proof of
// the entire graph, including the published routes and exact old module bytes.
export function inspectAssets(root: string, revision: string) {
  const directory = join(root, 'assets');
  for (const dir of [root, directory, join(root, '__static')]) {
    if (!lstatSync(dir).isDirectory())
      throw new Error('Unsafe build directory');
  }
  if (!release.test(revision)) throw new Error('Invalid release');
  const routes = hash(
    'sha256',
    read(join(root, '__static/docs-routes.json'), 4 * MiB),
  );
  const entry = read(join(root, 'index.html'), 2 * MiB).match(
    /src="\/assets\/(index-[\w-]{8}\.js)"/,
  )?.[1];
  if (!entry) throw new Error('Unknown browser entry');

  const native = new Set(readdirSync(directory));
  const files = new Map<string, string>();
  const names = new Set([entry]);
  const pages = new Set<string>();
  let bytes = 0;
  for (const name of names) {
    if (!fingerprint.test(name) || name.includes('..'))
      throw new Error('Unknown fingerprint');
    if (pages.has(name)) continue;
    const source = read(join(directory, name), 4 * MiB);
    bytes += Buffer.byteLength(source);
    if (bytes > 32 * MiB || files.size >= 512)
      throw new Error('Runtime graph over budget');
    files.set(name, source);
    // Fumadocs emits a lazy import table. Its page chunks are never candidates,
    // even when a page is still published. A changed page may require a reload.
    if (/^machine-readable-docs-[\w-]{8}\.js$/.test(name)) {
      for (const [, page] of source.matchAll(
        /"[^"]+\.mdx?":\(\)=>\w+\(\(\)=>import\(\x60\.\/([^\x60]+)\x60\)/g,
      )) {
        pages.add(page);
      }
    }
    for (const [, , , dependency] of source.matchAll(reference)) {
      names.add(dependency);
    }
    if (names.size > 12000) throw new Error('Too many references');
  }

  const hashes = Array.from(names, (name) =>
    name.slice(name.lastIndexOf('.') - 8, name.lastIndexOf('.')),
  );
  function digest(graph: Map<string, string>) {
    return hash(
      'sha256',
      JSON.stringify([
        routes,
        ...Array.from(graph, ([name, source]) => [
          name,
          hash('sha256', source),
        ]),
      ]),
    );
  }
  const manifest: Manifest = {
    version: 1,
    revision,
    hashes,
    digest: digest(files),
  };

  function plan(previous: Manifest) {
    if (
      previous.version !== 1 ||
      typeof previous.revision !== 'string' ||
      !release.test(previous.revision) ||
      !Array.isArray(previous.hashes) ||
      previous.hashes.length !== names.size ||
      !previous.hashes.every(
        (value) => typeof value === 'string' && /^[\w-]{8}$/.test(value),
      )
    ) {
      throw new Error('Incompatible manifest');
    }
    const renamed = new Map<string, string>();
    let index = 0;
    for (const name of names) {
      const old = name.replace(
        /[\w-]{8}(?=\.(?:js|css)$)/,
        previous.hashes[index++],
      );
      if (old !== name && native.has(old))
        throw new Error('Conflicting asset name');
      renamed.set(name, old);
    }
    const restored = new Map<string, string>();
    const additions = new Map<string, string>();
    let extra = 0;
    for (const [name, source] of files) {
      const old = renamed.get(name);
      if (!old) throw new Error('Incomplete graph');
      const output = source
        .replace(
          reference,
          (_, quote, prefix, dependency) =>
            quote + prefix + renamed.get(dependency) + quote,
        )
        .replaceAll(`\x60${revision}\x60`, `\x60${previous.revision}\x60`);
      restored.set(old, output);
      if (name === old) {
        if (source !== output) throw new Error('Conflicting asset bytes');
        continue;
      }
      extra += Buffer.byteLength(output);
      if (
        extra > 12 * MiB ||
        additions.size >= 128 ||
        pages.has(name) ||
        /sourceMappingURL\s*=/.test(source) ||
        /^(?:english-openapi-lookup|app\.zh-cn|config|search-data|search-index)-/.test(
          name,
        )
      ) {
        throw new Error('Unsafe or oversized additions');
      }
      additions.set(old, output);
    }
    if (digest(restored) !== previous.digest)
      throw new Error('Routes or module bytes changed');
    function apply() {
      for (const [name, source] of additions) {
        writeFileSync(join(directory, name), source, { flag: 'wx' });
      }
    }
    return { apply, count: additions.size, extra };
  }
  return { manifest, plan };
}
