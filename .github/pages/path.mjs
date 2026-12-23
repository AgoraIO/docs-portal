// TanStack Link already includes the base. Native links and fetch do not.
export function publicPath(value, base = import.meta.env.BASE_URL) {
  if (value === 'https://docs.shengwang.cn/introduction') {
    return `${base}introduction/`;
  }
  if (value === 'https://docs.agora.io/en/introduction') {
    return `${base}en/introduction/`;
  }
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.startsWith(base)
  ) {
    return value;
  }
  return base + value.slice(1);
}
