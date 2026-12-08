// Read the published spelling of a complete symbol, ignoring highlighting
// and rendered overload suffixes. Prose and partial names are not symbols.
// Pass the section URL when it is known: a generated declaration page is
// recognized from its route, not from the wording of its title.
//
// A member is an identifier or an Objective-C selector. A selector names a
// method by all of its "keyword:" parts, so "setClientRole:" and
// "setClientRole:options:" are different methods. AppleDoc prefixes a member
// with "–" (instance) or "+" (class); the marker is not part of the name. The
// final colon is dropped, so a one-part selector keeps its identifier form.
export function getCnApiSymbolSpelling(
  value: string,
  url?: string,
): string | undefined {
  const title = value
    .replace(/<\/?(?:mark|em)>/gi, '')
    .replace(/`/g, '')
    .trim()
    .replace(/\s*\[\d+\/\d+\]$/, '')
    .replace(/\(\)$/, '')
    .replace(/^[-–+]\s+(?=[A-Za-z_$][\w$]*(?::(?:[A-Za-z_$][\w$]*:)*)?$)/, '')
    .trim();
  if (/^(?:[A-Za-z_$][\w$]*:){2,}$/.test(title)) return title.slice(0, -1);
  const name = title.replace(/:$/, '');
  const symbol = /^[A-Za-z_$][\w$]*$/.test(name)
    ? name
    : getDeclaredSymbol(name, url);
  if (!symbol) return undefined;
  // Reference generators also emit one-word documentation headings beneath
  // members. Those headings are not evidence of an API with that name.
  if (
    /^(?:examples?|parameters?|returns?|remarks?|description|details|overloads?|methods?|properties|events?|constructors?|overview|signature|deprecated)$/i.test(
      symbol,
    )
  )
    return undefined;
  return symbol;
}

export function normalizeCnApiSymbol(value: string, url?: string) {
  return getCnApiSymbolSpelling(value, url)?.toLowerCase();
}

// Meilisearch folds string filter values. Encode the ASCII declaration spelling
// as pairs of hex digits so equality can distinguish e.g. a type from a field.
export function cnApiSpellingKey(symbol: string) {
  return Array.from(symbol, (char) => char.charCodeAt(0).toString(16)).join('');
}

// A user can enter a generated name as separate words. Keep this inferred
// spelling distinct from a literal section title.
export function joinCnApiSymbolWords(query: string): string | undefined {
  return /^[a-zA-Z]\w*(?:\s+[a-zA-Z]\w*)+$/.test(query)
    ? normalizeCnApiSymbol(query.replace(/\s+/g, ''))
    : undefined;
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
