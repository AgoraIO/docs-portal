// Run from the repo root with FontTools and Brotli installed:
// node scripts/subset-cn-font.mjs /path/to/MiSansVF.ttf
// MiSans 4.009 from https://hyperos.mi.com/font/download
// Upload the versioned file per docs/agents/static-asset-upload.md, verify
// the CDN response, then update the four URLs in src/styles/app.zh-cn.css.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync } from 'node:fs';

const font = process.argv[2];
if (!font) throw new Error('Pass the path to MiSansVF.ttf');

const files = execFileSync(
  'git',
  ['ls-files', '-z', 'content/docs/zh-CN', 'content/openapi', 'src'],
  { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
);
const characters = new Set();
for (const file of files.split('\0')) {
  if (!/\.(mdx?|json|ya?ml|tsx?)$/.test(file)) continue;
  if (file.includes('.test.') || file.startsWith('src/generated/')) continue;
  const text = readFileSync(file, 'utf8');
  for (const character of text.replace(/\p{ASCII}/gu, '')) {
    characters.add(character);
  }
}

const directory = '.agent/artifacts/cn-font';
mkdirSync(directory, { recursive: true });
const output = `${directory}/MiSans-CN.woff2`;
execFileSync('pyftsubset', [
  font,
  '--flavor=woff2',
  '--unicodes=0020-00FF',
  `--text=${[...characters].sort().join('')}`,
  '--layout-features=*',
  '--name-IDs=*',
  '--name-languages=*',
  `--output-file=${output}`,
]);

const bytes = readFileSync(output);
if (bytes.toString('ascii', 0, 4) !== 'wOF2' || bytes.length >= 1_000_000) {
  throw new Error('Expected a MiSans WOFF2 subset under 1 MB');
}
const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
const filename = `MiSans-CN-${hash}.woff2`;
renameSync(output, `${directory}/${filename}`);
console.log(`${directory}/${filename} (${bytes.length} bytes)`);
console.log(`https://web-cdn.agora.io/docs-portal/fonts/misans/${filename}`);
