const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./helpers/load-module');
const root = path.join(__dirname, '../../readvibe/src');
const keys = { TOKEN: 'readvibe_token', USER: 'readvibe_user' };
function storage() { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) }; }
function session(globals) { return load(path.join(root, 'services/session.js'), { '../constants': { STORAGE_KEYS: keys } }, globals); }

test('remember choice switches storage, survives reload in the chosen storage and logout clears both', () => {
  const globals = { window: {}, localStorage: storage(), sessionStorage: storage() };
  const api = session(globals);
  const auth = load(path.join(root, 'redux/slices/authSlice.js'), {
    '@reduxjs/toolkit': require('../../readvibe/node_modules/@reduxjs/toolkit'), '../../services/session': api,
  });
  let state = auth.default(undefined, { type: '@@init' });
  for (const remember of [false, true, false]) {
    state = auth.default(state, auth.setCredentials({ user: { id: 1 }, token: 'fixture', remember }));
    assert.equal(globals.localStorage.getItem(keys.TOKEN), remember ? 'fixture' : null);
    assert.equal(globals.sessionStorage.getItem(keys.TOKEN), remember ? null : 'fixture');
    assert.equal(session(globals).readSession().remember, remember);
    state = auth.default(state, auth.updateUserProfile({ name: 'Updated reader' }));
    assert.equal(api.readSession().remember, remember);
  }
  state = auth.default(state, auth.logout());
  assert.equal(state.token, null);
  assert.equal(globals.localStorage.getItem(keys.TOKEN), null);
  assert.equal(globals.sessionStorage.getItem(keys.TOKEN), null);
});

test('session storage is safe during SSR or when browser storage is blocked', () => {
  assert.equal(session({}).readSession().token, null);
  const blocked = { getItem() { throw new Error('Blocked'); }, setItem() { throw new Error('Blocked'); }, removeItem() { throw new Error('Blocked'); } };
  const api = session({ window: {}, localStorage: blocked, sessionStorage: blocked });
  assert.doesNotThrow(() => api.saveSession({ token: 'fixture', user: { id: 1 } }));
  assert.equal(api.readSession().token, null);
  assert.doesNotThrow(api.clearSession);
});

test('return destination preserves internal routes, queries and hashes and rejects external or login loops', () => {
  const { safeReturnTo, loginHref } = load(path.join(root, 'services/auth-navigation.js'), {}, { URL });
  const target = '/books/5?tab=reviews&action=review#book-reviews';
  assert.equal(safeReturnTo(target), target);
  assert.equal(new URL(loginHref(target), 'https://readvibe.local').searchParams.get('returnTo'), target);
  assert.match(safeReturnTo('/vibe-card?quote=Some%20words'), /^\/vibe-card/);
  for (const unsafe of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/%2f%2fevil.example', '/%5cevil.example', '/%0aevil', 'javascript:alert(1)', '/login', '/%6cogin', '/register', '/forgot-password']) {
    assert.equal(safeReturnTo(unsafe), '/discover', String(unsafe));
  }
});
