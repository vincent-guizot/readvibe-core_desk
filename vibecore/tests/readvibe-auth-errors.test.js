const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./helpers/load-module');
const source = (file) => path.join(__dirname, '../../readvibe/src/services', file);

function setup(activeToken) {
  let reject;
  const events = [];
  const http = { interceptors: { request: { use() {} }, response: { use(_, handler) { reject = handler; } } } };
  load(source('http.js'), {
    axios: { create: () => http }, './api-error': load(source('api-error.js')), './session': { readSession: () => ({ token: activeToken }) },
  }, {
    process: { env: {} }, localStorage: { getItem: () => activeToken },
    window: { dispatchEvent: event => events.push(event.type) }, Event,
  });
  return { reject, events };
}

test('protected 401 uses a login message and expires only the matching active session', async () => {
  const { reject, events } = setup('current');
  await assert.rejects(reject({ response: { status: 401, data: { message: 'Token otentikasi tidak ditemukan.' } },
    config: { url: '/api/reviews', headers: { Authorization: 'Bearer current' } },
  }), error => error.statusCode === 401 && error.message === 'Please sign in to continue.');
  assert.deepEqual(events, ['readvibe:session-expired']);
});

test('a late 401 from another session cannot log out the current account', async () => {
  for (const activeToken of ['new-session', null]) {
    const { reject, events } = setup(activeToken);
    await assert.rejects(reject({ response: { status: 401, data: {} },
      config: { url: '/api/wishlists', headers: { Authorization: 'Bearer old-session' } },
    }));
    assert.deepEqual(events, []);
  }
});

test('incorrect login credentials retain their useful error and do not trigger session expiry', async () => {
  const { reject, events } = setup('current');
  await assert.rejects(reject({ response: { status: 401, data: { message: 'Email atau password salah.' } },
    config: { url: '/api/auth/login', headers: { Authorization: 'Bearer current' } },
  }), /Email atau password salah/);
  assert.deepEqual(events, []);
});
