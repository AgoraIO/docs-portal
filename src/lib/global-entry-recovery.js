// Runs before the app can install its navigation error handler.
(() => {
  const guard = document.currentScript;
  const build = guard.dataset.docsBuild;
  guard.remove();
  const key = 'docs-portal:entry-reload';
  const asset = /^\/assets\/index-[\w-]{8}\.js$/;
  const version = /^(\d{13})-([a-f0-9]{40})$/;

  function attempted() {
    return (
      sessionStorage.getItem(key) !== null ||
      sessionStorage.getItem(
        'docs-portal:vite-preload-error-reload-attempted',
      ) !== null ||
      window.name.startsWith('docs-portal:vite-preload-error:')
    );
  }

  async function recover(entry) {
    if (attempted() || !navigator.onLine) return;
    const initial = location.href;
    const options = {
      cache: 'no-store',
      credentials: 'omit',
      mode: 'same-origin',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(6000),
    };
    const head = { ...options, method: 'HEAD' };
    // A module error can also mean a missing dependency or an invalid module.
    const missing = await fetch(entry, head);
    if (missing.url !== entry || ![404, 410].includes(missing.status)) return;

    // Probe only the same document path. Keep the query and fragment local.
    const url = location.origin + location.pathname;
    const page = await fetch(url, options);
    if (
      page.url !== url ||
      page.status !== 200 ||
      !/^text\/html(?:;|$)/i.test(page.headers.get('content-type'))
    )
      return;
    const html = await page.text();
    const current = version.exec(build);
    // Escape opening brackets so static HTML transforms skip these patterns.
    const next = version.exec(
      html.match(/\x3cscript data-docs-build="([^"]+)">/)?.[1],
    );
    const path = html.match(
      /\x3cscript type="module" async="" src="([^"]+)"><\/script>/,
    )?.[1];
    if (
      !current ||
      !next ||
      next[1] <= current[1] ||
      next[2] === current[2] ||
      !asset.test(path) ||
      html.match(/\x3clink rel="modulepreload" href="([^"]+)"/)?.[1] !== path ||
      location.origin + path === entry
    )
      return;

    const replacement = await fetch(location.origin + path, head);
    if (
      replacement.url !== location.origin + path ||
      replacement.status !== 200 ||
      !/^(?:application|text)\/javascript(?:;|$)/i.test(
        replacement.headers.get('content-type'),
      ) ||
      !navigator.onLine ||
      options.signal.aborted ||
      location.href !== initial ||
      attempted()
    )
      return;
    sessionStorage.setItem(key, '1');
    if (sessionStorage.getItem(key) === '1') location.reload();
  }

  function onError(event) {
    const script = event.target;
    if (
      !event.isTrusted ||
      !(script instanceof HTMLScriptElement) ||
      script.type !== 'module' ||
      !script.async ||
      !asset.test(script.getAttribute('src')) ||
      script.src !== location.origin + script.getAttribute('src') ||
      script.src !== document.querySelector('link[rel="modulepreload"]')?.href
    )
      return;
    window.removeEventListener('error', onError, true);
    // Offline, blocked storage and inconclusive probes leave the page alone.
    recover(script.src).catch(() => {});
  }

  window.addEventListener('error', onError, true);
  window.addEventListener(
    'load',
    () => window.removeEventListener('error', onError, true),
    { once: true },
  );
})();
