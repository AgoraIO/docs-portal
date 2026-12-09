import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import models from './models.json' with { type: 'json' };
const dest = process.argv[2];
if (!dest) throw Error('Supply a local model directory.');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
for (const model of models)
  for (const [file, expected] of Object.entries(model.files)) {
    const output = path.join(dest, model.id, file);
    try {
      if (sha(await readFile(output)) === expected) continue;
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    const response = await fetch(
      'https://huggingface.co/' +
        model.repo +
        '/resolve/' +
        model.revision +
        '/' +
        file,
      { signal: AbortSignal.timeout(180_000) },
    );
    if (!response.ok)
      throw Error(
        'Could not fetch ' +
          model.id +
          '/' +
          file +
          ' (' +
          response.status +
          ')',
      );
    const bytes = Buffer.from(await response.arrayBuffer());
    if (sha(bytes) !== expected)
      throw Error('Unexpected model checksum for ' + file);
    await mkdir(path.dirname(output), { recursive: true });
    const temp = output + '.' + randomUUID();
    try {
      await writeFile(temp, bytes);
      await rename(temp, output);
    } finally {
      await rm(temp, { force: true });
    }
  }
