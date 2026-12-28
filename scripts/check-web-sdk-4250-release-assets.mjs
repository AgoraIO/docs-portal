// Run immediately before publishing the Web SDK 4.25.0 documentation.
// These are release targets, not a claim that the artifacts already exist.
const version = '4.25.0';
const registry = 'https://registry.npmjs.org/agora-rtc-sdk-ng';
const assets = [
  {
    name: 'JavaScript CDN',
    url: `https://download.agora.io/sdk/release/AgoraRTC_N-${version}.js`,
    check: (bytes) =>
      /(?:VERSION|version|AgoraRTC|Agora Web SDK)/i.test(
        new TextDecoder().decode(bytes),
      ) && new TextDecoder().decode(bytes).includes(version),
  },
  {
    name: 'Full SDK ZIP',
    url: 'https://download.agora.io/sdk/release/Agora_Web_SDK_v4_25_0_FULL.zip',
    check: (bytes) =>
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      bytes[2] === 0x03 &&
      bytes[3] === 0x04,
  },
  ...['presuboptions', 'areaoptions'].map((type) => ({
    name: `English API: ${type}`,
    url: `https://api-ref.agora.io/en/video-sdk/web/4.x/interfaces/${type}.html`,
    check: (bytes) => {
      const html = new TextDecoder().decode(bytes);
      return html.toLowerCase().includes(type) && html.includes(`v${version}`);
    },
  })),
];

async function inspectAsset(asset) {
  const response = await fetch(asset.url, {
    headers: { Range: 'bytes=0-524287' },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return {
      name: asset.name,
      url: asset.url,
      status: response.status,
      ok: false,
    };
  }
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (length < 524288) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.subarray(0, 524288 - length);
      chunks.push(chunk);
      length += chunk.length;
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return {
    name: asset.name,
    url: asset.url,
    status: response.status,
    ok: asset.check(bytes),
  };
}

async function inspectRegistry(suffix, name) {
  const url = `${registry}/${suffix}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) {
    await response.body?.cancel();
    return { name, url, status: response.status, ok: false };
  }
  const data = await response.json();
  const tarballMatches =
    data.dist?.tarball === `${registry}/-/agora-rtc-sdk-ng-${version}.tgz`;
  const tarball = tarballMatches
    ? await fetch(data.dist.tarball, {
        method: 'HEAD',
        signal: AbortSignal.timeout(20000),
      })
    : undefined;
  return {
    name,
    url,
    status: response.status,
    version: data.version,
    tarball: data.dist?.tarball,
    tarballStatus: tarball?.status,
    ok: data.version === version && tarballMatches && tarball?.ok === true,
  };
}

const tasks = [
  ...assets.map((asset) => () => inspectAsset(asset)),
  () => inspectRegistry(version, 'npm version'),
  () => inspectRegistry('latest', 'npm latest tag'),
];
const results = await Promise.all(
  tasks.map(async (task) => {
    try {
      return await task();
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }),
);
const ready = results.every((result) => result.ok);
console.log(
  JSON.stringify(
    { checkedAt: new Date().toISOString(), version, ready, results },
    null,
    2,
  ),
);
if (!ready) process.exitCode = 1;
