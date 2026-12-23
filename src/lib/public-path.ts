// TanStack Router applies the base to Link. Native anchors and fetch need it too.
export function publicPath(
  path: string,
  base = import.meta.env?.BASE_URL ?? '/',
) {
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith(base)) {
    return path;
  }

  return base + path.slice(1);
}
