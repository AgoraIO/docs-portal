import { publicPath } from './path.mjs';

export async function pagesFetch(input, options) {
  if (typeof input === 'string' && input.startsWith('/api/search?')) {
    const { search } = await import('./search.mjs');
    return Response.json(
      await search(new URL(input, location.origin).searchParams),
    );
  }
  const url = publicPath(input);
  if (typeof input === 'string' && input.startsWith('/__static/docs')) {
    const response = await fetch(`${url}.gz`, options);
    if (!response.ok) {
      return response;
    }
    return new Response(
      response.body.pipeThrough(new DecompressionStream('gzip')),
      {
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
  return fetch(url, options);
}
