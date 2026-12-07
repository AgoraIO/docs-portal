// Search records preserve rendered Markdown table rows, lists and declaration text.
// Capture the value and its source line together so snippets use the same evidence.
function* visibleLines(content: string) {
  let fence = '';
  for (const line of content.split('\n')) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker.startsWith(fence)) fence = '';
      continue;
    }
    if (!fence) yield line;
  }
}

// The fallback preserves an exact signed integer seen in a document. Full-text
// tokenization alone cannot distinguish a negative value from the unsigned one.
export function* signedLiterals(content: string) {
  for (const line of visibleLines(content)) {
    for (const match of line.matchAll(/(?<![\w.+-])-\d+(?![\w]|[.-]\d)/g))
      yield { token: match[0], line, start: match.index };
  }
}

const valueHeader =
  /错误码|错误代码|返回码|返回值|状态码|取值|枚举值|error\s*code|return\s*(?:code|value)|status\s*code|^(?:code|value|值)$/i;

export function* signedDefinitions(
  content: string,
  headings: readonly string[] = [],
) {
  // A numeric column below a published diagnostic heading keeps its meaning
  // across SDK languages, even if the generator renames both the column and the enum.
  const diagnosticSection = headings.some((heading) =>
    /错误码|返回码|返回值|状态码|\b(?:errors?|(?:return|status|error) codes?|return values?)\b/i.test(
      heading,
    ),
  );
  let valueColumns: number[] = [];
  let previousRow: string[] = [];
  for (const line of visibleLines(content)) {
    if (line.trimStart().startsWith('|')) {
      const cells = [...line.matchAll(/\|((?:\\.|[^\\|])*)/g)];
      if (line.trimEnd().endsWith('|')) cells.pop();
      const values = cells.map((cell) => cell[1].trim());
      if (values.length && values.every((cell) => /^:?-{2,}:?$/.test(cell))) {
        valueColumns = previousRow.flatMap((header, i) =>
          valueHeader.test(header) ? [i] : [],
        );
      } else {
        // SDK reference tables pair a numeric value with an enum constant.
        // This also identifies the value when a generator changes its column label.
        const hasConstant = values.some((cell) =>
          /^`?[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+`?$/.test(cell),
        );
        for (const [i, cell] of values.entries()) {
          const match = cell.match(/^`?(-\d+)`?\s*([:：]|$)/);
          if (
            !match ||
            !(
              match[2] ||
              diagnosticSection ||
              hasConstant ||
              valueColumns.includes(i)
            )
          )
            continue;
          yield {
            token: match[1],
            line,
            start: cells[i].index + cells[i][0].indexOf(match[1]),
          };
        }
      }
      previousRow = values;
    } else {
      previousRow = [];
      valueColumns = [];
    }
    for (const m of line.matchAll(
      /(?:^\s*(?:[-*+]\s+|\d+[.)]\s+)?|[（(])\s*`?(-\d+)`?\s*(?:[（(][A-Za-z_]\w*[)）]|[)）])?\s*[:：]/g,
    )) {
      yield { token: m[1], line, start: m.index + m[0].indexOf(m[1]) };
    }
  }
}

const diagnosticToken =
  /(?<![\w.+-])(?:-?\d+(?:-\d+)*|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)(?![\w-]|\.\d)/g;
const diagnosticWords =
  /错误(?:代码|码)?|报错|失败|返回(?:值|码)?|异常|状态码|方法|调用|服务端|接口|出现|提示|为什么|怎么(?:办)?|如何|\b(?:http|error|code|status|returns?)\b/gi;

export function titleCodes(title: string) {
  const text = title.replaceAll('`', '');
  const codes = new Set<string>();
  for (const match of text.matchAll(diagnosticToken)) {
    const token = match[0];
    const before = text.slice(0, match.index).trimEnd();
    const after = text.slice(match.index + token.length).trimStart();
    // A quantity, OS version, or ordinal inside a FAQ is not a status code.
    if (
      (!before && /^[:：]/.test(after)) ||
      /(?:错误(?:码|代码)?|代码|状态码|返回(?:值|码)?|报(?:错)?|HTTP|error(?: code)?|status(?: code)?|returns?)\s*[:：=]?$/i.test(
        before,
      ) ||
      /^(?:错误|异常|失败|error\b)/i.test(after) ||
      /(?:^|_)(?:ERR(?:OR)?|FAIL(?:ED|URE)?)(?:_|$)/.test(token)
    )
      codes.add(token);
  }
  return [...codes];
}

export function isSignedDiagnosticCode(code: string) {
  return /^-\d+$/.test(code);
}

export function diagnosticQuery(query: string) {
  const text = query.trim().replace(/^"(.*)"$/, '$1');
  const codes = [...new Set(text.match(diagnosticToken) ?? [])];
  if (!codes.length) return;
  const rest = text.replace(diagnosticToken, ' ');
  // Keep additional qualifiers (such as a method name) when searching FAQ titles.
  const qualifiers =
    rest.replace(diagnosticWords, ' ').match(/[\p{L}\p{N}_]+/gu) ?? [];
  if (
    qualifiers.length &&
    !codes.some(isSignedDiagnosticCode) &&
    rest === rest.replace(diagnosticWords, ' ')
  )
    return;
  return { codes, qualifiers };
}

export function matchesDiagnosticTitle(
  title: string,
  diagnostic: NonNullable<ReturnType<typeof diagnosticQuery>>,
) {
  const codes = titleCodes(title);
  return (
    diagnostic.codes.every((code) => codes.includes(code)) &&
    diagnostic.qualifiers.every((word) =>
      title.toLowerCase().includes(word.toLowerCase()),
    )
  );
}
