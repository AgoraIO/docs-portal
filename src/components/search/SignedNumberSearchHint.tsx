import {
  diagnosticQuery,
  isSignedDiagnosticCode,
} from '@/lib/search/cn-diagnostic-codes';

export function SignedNumberSearchHint({ query }: { query: string }) {
  if (!diagnosticQuery(query)?.codes.some(isSignedDiagnosticCode)) return null;
  return (
    <p className="px-3 py-2 text-xs text-muted-foreground">
      负数按完整数值搜索，两边的英文双引号可省略。先查当前范围内的定义，没有匹配的定义时再查正文中相同的数值。
    </p>
  );
}
