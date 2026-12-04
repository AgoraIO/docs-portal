import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sdkDownloadPlatforms } from '../../src/components/docs-overview/sdk-downloads-data';

// The C++ reference covers several operating systems. Qualify an overload
// for Windows only if the Windows distribution declares the whole overload set.
export async function windowsEngineMethods(cache?: string) {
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
    const list = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' });
    const header = list
      .split('\n')
      .find((name) => name.endsWith('/IAgoraRtcEngine.h'));
    if (!header) throw new Error('Missing Windows IRtcEngine header');
    const source = execFileSync('unzip', ['-p', file, header], {
      encoding: 'utf8',
      maxBuffer: 8000000,
    });
    const declarations = execFileSync(
      'cc',
      ['-E', '-P', '-undef', '-D_WIN32', '-D_WIN64', '-x', 'c++', '-'],
      {
        input: source.replace(/^\s*#\s*(?:include\b.*|pragma once).*$/gm, ''),
        encoding: 'utf8',
        maxBuffer: 8000000,
      },
    );
    const body = /class IRtcEngine\s*:[^{]+\{([\s\S]*?)^};/m.exec(
      declarations,
    )?.[1];
    if (!body) throw new Error('Missing Windows IRtcEngine declarations');
    const counts = new Map<string, number>();
    for (const match of body.matchAll(/\bvirtual\s+[\w :*&]+?\s+(\w+)\s*\(/g)) {
      counts.set(match[1], (counts.get(match[1]) ?? 0) + 1);
    }
    if (!counts.size)
      throw new Error('Empty Windows IRtcEngine method inventory');
    return counts;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
