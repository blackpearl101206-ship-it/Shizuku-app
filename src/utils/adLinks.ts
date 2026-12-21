export function getSafeAdHref(input: string): string | null {
  const value = input.trim();
  if (!value || value.includes('\\') || /[\u0000-\u001f]/.test(value)) {
    return null;
  }

  if (value.startsWith('/') && !value.startsWith('//')) {
    try {
      const url = new URL(value, window.location.origin);
      return url.origin === window.location.origin
        ? `${url.pathname}${url.search}${url.hash}`
        : null;
    } catch {
      return null;
    }
  }

  try {
    const url = new URL(value);
    if (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}
