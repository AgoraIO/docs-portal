// Match complete indexed symbols, independently of query casing, highlighting
// or a rendered overload suffix. Prose and partial names are not symbols.
export function normalizeCnApiSymbol(value: string): string | undefined {
  const title = value
    .replace(/<\/?(?:mark|em)>/gi, '')
    .replace(/`/g, '')
    .trim()
    .replace(/\s*\[\d+\/\d+\]$/, '')
    .replace(/\(\)$/, '')
    .replace(/:$/, '')
    .trim();
  // Published AppleDoc/Doxygen titles include generator labels and namespaces.
  const declaration = title.match(
    /^([\w.$:]+)\s*(?:class|struct|protocol|interface|enum|类|结构体|协议|枚举)\s*(?:reference|参考)$/i,
  );
  const symbol = declaration
    ? (declaration[1].split(/::|\./).at(-1) ?? '')
    : title;
  if (!/^[A-Za-z_$][\w$]*$/.test(symbol)) return undefined;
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
