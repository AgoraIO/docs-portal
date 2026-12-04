// Match complete indexed symbols, independently of query casing, highlighting
// or a rendered overload suffix. Prose and partial names are not symbols.
// Pass the section URL when it is known: a generated declaration page is
// recognized from its route, not from the wording of its title.
export function normalizeCnApiSymbol(
  value: string,
  url?: string,
): string | undefined {
  const title = value
    .replace(/<\/?(?:mark|em)>/gi, '')
    .replace(/`/g, '')
    .trim()
    .replace(/\s*\[\d+\/\d+\]$/, '')
    .replace(/\(\)$/, '')
    .replace(/:$/, '')
    .trim();
  const symbol = /^[A-Za-z_$][\w$]*$/.test(title)
    ? title
    : getDeclaredSymbol(title, url);
  if (!symbol) return undefined;
  // Reference generators also emit one-word documentation headings beneath
  // members. Those headings are not evidence of an API with that name.
  if (
    /^(?:examples?|parameters?|returns?|remarks?|description|details|overloads?|methods?|properties|events?|constructors?|overview|signature|deprecated)$/i.test(
      symbol,
    )
  )
    return undefined;
  return symbol.toLowerCase();
}

// Doxygen and AppleDoc name a declaration page after the declared type and
// title it "<qualified name><kind label> <reference label>". The kind label is
// localized generator output, so it is not interpreted. The page is a
// declaration only when its route ends with the generator's encoding of the
// same qualified name (Doxygen writes "::" as "_1_1" and a capital as "_x").
function getDeclaredSymbol(title: string, url?: string) {
  const declaration = title.match(
    /^([A-Za-z_$][\w$]*(?:(?:::|\.)[A-Za-z_$][\w$]*)*)(?:\s*\S+)?\s+(?:reference|参考)$/i,
  );
  if (!declaration || !url) return undefined;
  const page = url.split(/[?#]/, 1)[0].replace(/\/$/, '').split('/').at(-1);
  if (!page) return undefined;
  const route = page.toLowerCase().replace(/-1-1/g, '').replace(/-/g, '');
  const name = declaration[1].toLowerCase().replace(/::|[._]/g, '');
  // The remaining route prefix is the generator's kind keyword, if any.
  if (!route.endsWith(name) || !/^[a-z]*$/.test(route.slice(0, -name.length)))
    return undefined;
  return declaration[1].split(/::|\./).at(-1);
}
