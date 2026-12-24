import { STORAGE_KEYS } from '../constants';

export function readSession() {
  if (typeof window === 'undefined') return { token: null, remember: false };
  for (const remember of [false, true]) {
    try {
      const storage = remember ? localStorage : sessionStorage;
      const token = storage.getItem(STORAGE_KEYS.TOKEN);
      if (token) return { token, remember };
    } catch { /* Storage may be unavailable in private browsing. */ }
  }
  return { token: null, remember: false };
}

export function clearSession() {
  if (typeof window === 'undefined') return;
  for (const remember of [false, true]) {
    try {
      const storage = remember ? localStorage : sessionStorage;
      storage.removeItem(STORAGE_KEYS.TOKEN);
      storage.removeItem(STORAGE_KEYS.USER);
    } catch { /* Clearing the other storage must still be attempted. */ }
  }
}

export function saveSession({ token, user, remember = false }) {
  clearSession();
  if (typeof window === 'undefined' || !token) return;
  try {
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(STORAGE_KEYS.TOKEN, token);
    storage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  } catch { /* A blocked storage must not crash the login form. */ }
}
