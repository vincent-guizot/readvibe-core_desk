export const AUTH_ROUTES = ['/login', '/register', '/forgot-password'];

export function safeReturnTo(value) {
  if (typeof value !== 'string' || !value.startsWith('/')) return '/discover';
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(decoded)) return '/discover';
    const url = new URL(value, 'https://readvibe.local');
    if (url.origin !== 'https://readvibe.local' || AUTH_ROUTES.includes(decodeURIComponent(url.pathname).replace(/\/$/, ''))) return '/discover';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return '/discover'; }
}

export const loginHref = (returnTo) => `/login?returnTo=${encodeURIComponent(safeReturnTo(returnTo))}`;
