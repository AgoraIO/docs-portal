import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sdkDownloadPlatforms } from '../../src/components/docs-overview/sdk-downloads-data';

type NativeType = {
  methods: Map<string, number>;
  values: Set<string>;
};

function readTypes(source: string, types: Map<string, NativeType | undefined>) {
  // DITA lists members by declaring type. Match that type and direct
  // declarations in the published high-level headers before setting an OS facet.
  const declarations =
    /\b(enum(?:\s+class)?|class|struct)\s+(\w+)\s*(?::[^;{}]+)?\s*\{/g;
  for (const match of source.matchAll(declarations)) {
    let body = '';
    let depth = 1;
    for (let i = match.index + match[0].length; i < source.length; i++) {
      const c = source[i];
      if (c === '{') depth++;
      if (c === '}') depth--;
      if (!depth) break;
      if (depth === 1) body += c === '}' ? ';' : c;
    }
    const name = match[2];
    // The DITA title omits the native namespace. Multiple declarations with
    // the same name cannot establish an OS-specific destination on that basis.
    if (types.has(name)) {
      types.set(name, undefined);
      continue;
    }
    const type: NativeType = { methods: new Map(), values: new Set() };
    if (match[1].startsWith('enum')) {
      for (const item of body.split(',')) {
        const member = /^\s*(\w+)\s*(?:=|$)/u.exec(item)?.[1];
        if (member) type.values.add(member);
      }
    } else {
      for (const m of body.matchAll(/\bvirtual\s+[\w :*&<>]+?\s+(\w+)\s*\(/gu))
        type.methods.set(m[1], (type.methods.get(m[1]) ?? 0) + 1);
    }
    types.set(name, type);
  }
}

export async function windowsNativeTypes(cache?: string) {
  const release = sdkDownloadPlatforms
    .find((p) => p.id === 'windows')
    ?.core.find((p) => p.id === 'video-sdk-windows')?.versions[0];
  if (
    !release?.downloadLink?.startsWith('https://download.agora.io/sdk/release/')
  )
    throw new Error('Missing published Windows SDK download');
  const directory = await mkdtemp(join(tmpdir(), 'agora-english-sdk-'));
  try {
    const file = cache
      ? join(cache, 'windows.zip')
      : join(directory, 'sdk.zip');
    if (!cache) {
      const response = await fetch(release.downloadLink, {
        signal: AbortSignal.timeout(180000),
      });
      if (!response.ok)
        throw new Error(
          'Cannot read published Windows SDK: ' + response.status,
        );
      await writeFile(file, new Uint8Array(await response.arrayBuffer()));
    }
    const paths = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' })
      .split('\n')
      .filter((name) => /\/high_level_api\/include\/[^/]+\.h$/u.test(name));
    if (!paths.length) throw new Error('Missing public Windows SDK headers');
    const types = new Map<string, NativeType | undefined>();
    for (const path of paths) {
      const source = execFileSync('unzip', ['-p', file, path], {
        encoding: 'utf8',
        maxBuffer: 8000000,
      });
      const declarations = execFileSync(
        'cc',
        ['-E', '-P', '-undef', '-D_WIN32', '-D_WIN64', '-x', 'c++', '-'],
        {
          // Each public header is scanned once. System includes are target-specific.
          input: source.replace(/^\s*#\s*(?:include\b.*|pragma once).*$/gm, ''),
          encoding: 'utf8',
          maxBuffer: 8000000,
        },
      );
      readTypes(declarations, types);
    }
    if (![...types.values()].some(Boolean))
      throw new Error('Empty Windows SDK type inventory');
    return types;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
