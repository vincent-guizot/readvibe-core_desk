import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { configureStore } from '@reduxjs/toolkit';
import booksReducer, { saveBook, deleteBook } from '../src/features/books/booksSlice.js';

// Replace only the HTTP boundary; exercise the real workspace reducers and thunks.
const httpFixture = new URL('./fixtures/workspace-http.js', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.endsWith('/services/workspace-api.js') && specifier === './http') {
      return { url: httpFixture, shortCircuit: true };
    }
    if (context.parentURL?.endsWith('/workspace/workspaceSlice.js') && specifier === '../../services/workspace-api') {
      return nextResolve('../../services/workspace-api.js', context);
    }
    return nextResolve(specifier, context);
  },
});
const { setWorkspaceGet } = await import('./fixtures/workspace-http.js');
const { default: workspaceReducer, fetchResource, refreshWorkspace, resetWorkspace } = await import('../src/features/workspace/workspaceSlice.js');
const { createBookWorkspaceSync } = await import('../src/features/books/book-workspace-sync.js');

function createStore(booksApi) {
  const sync = createBookWorkspaceSync();
  return configureStore({
    reducer: { books: booksReducer, workspace: workspaceReducer },
    middleware: (defaults) => defaults({ thunk: { extraArgument: { booksApi } } }).prepend(sync.middleware),
  });
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

const booksUrl = '/api/books?limit=100';
const dashboardUrl = '/api/analytics/overview';

async function waitForRefresh(store) {
  // Listener effects refresh in the background, without delaying a successful save.
  for (let attempt = 0; attempt < 20; attempt++) {
    if (store.getState().workspace.dashboardData.data && !store.getState().workspace.dashboardData.loading && !store.getState().workspace.books.loading) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.fail('Book and dashboard refresh did not finish');
}

test('successful create, edit and delete refresh the catalog and dashboard from the server', async () => {
  for (const operation of ['create', 'update', 'remove']) {
    const calls = [];
    const catalog = operation === 'remove' ? [] : [{ id: 7, title: 'Updated title', stock: 2 }];
    const dashboard = { totalBooks: catalog.length, lowStockBooks: catalog.length, recentBooks: catalog };
    setWorkspaceGet(async (url) => {
      calls.push(url);
      return { data: url === dashboardUrl ? dashboard : catalog };
    });
    const store = createStore({ [operation]: async () => ({ data: { id: 7 } }) });
    await store.dispatch(operation === 'remove' ? deleteBook(7) : saveBook({ ...(operation === 'update' ? { id: 7 } : {}), payload: { title: 'Updated title', stock: 2 } }));
    await waitForRefresh(store);
    assert.deepEqual(calls.sort(), [booksUrl, dashboardUrl].sort());
    assert.deepEqual(store.getState().workspace.dashboardData.data, dashboard);
    assert.deepEqual(store.getState().workspace.books.data, catalog);
  }
});

test('older in-flight catalog and dashboard responses cannot suppress or overwrite the post-save refresh', async () => {
  const oldDashboard = deferred();
  const oldCatalog = deferred();
  let dashboardCalls = 0;
  let catalogCalls = 0;
  setWorkspaceGet(async (url) => {
    if (url === dashboardUrl && ++dashboardCalls === 1) return oldDashboard.promise;
    if (url === booksUrl && ++catalogCalls === 1) return oldCatalog.promise;
    return { data: url === dashboardUrl ? { totalBooks: 2, recentBooks: [{ id: 2 }] } : [{ id: 2 }] };
  });
  const store = createStore({ create: async () => ({ data: { id: 2 } }) });
  const old = store.dispatch(fetchResource('dashboardData'));
  const oldBooks = store.dispatch(fetchResource('books'));
  await store.dispatch(saveBook({ payload: {} }));
  await waitForRefresh(store);
  assert.equal(dashboardCalls, 2);
  assert.equal(catalogCalls, 2);
  oldDashboard.resolve({ data: { totalBooks: 1, recentBooks: [{ id: 1 }] } });
  oldCatalog.resolve({ data: [{ id: 1 }] });
  await Promise.all([old, oldBooks]);
  assert.equal(store.getState().workspace.dashboardData.data.totalBooks, 2);
  assert.deepEqual(store.getState().workspace.books.data, [{ id: 2 }]);
});

test('failed and stale-session mutations do not refresh any workspace data', async () => {
  const calls = [];
  setWorkspaceGet(async (url) => { calls.push(url); return { data: [] }; });
  const pendingSave = deferred();
  const store = createStore({
    create: () => pendingSave.promise,
    remove: async () => { throw new Error('Delete rejected'); },
  });
  await store.dispatch(deleteBook(1));
  const pending = store.dispatch(saveBook({ payload: {} }));
  store.dispatch(resetWorkspace());
  pendingSave.resolve({ data: { id: 1 } });
  await pending;
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, []);
});

test('a failed dashboard refresh preserves the successful save and can be retried', async () => {
  setWorkspaceGet(async (url) => {
    if (url === dashboardUrl) throw new Error('Dashboard unavailable');
    return { data: [{ id: 3 }] };
  });
  const store = createStore({ create: async () => ({ data: { id: 3 } }) });
  const result = await store.dispatch(saveBook({ payload: {} }));
  assert.ok(saveBook.fulfilled.match(result));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(store.getState().books.save.error, null);
  assert.equal(store.getState().workspace.dashboardData.error, 'Dashboard unavailable');
  assert.equal(store.getState().workspace.dashboardData.loading, false);
  assert.deepEqual(store.getState().workspace.books.data, [{ id: 3 }]);

  setWorkspaceGet(async (url) => ({ data: url === dashboardUrl ? { totalBooks: 3 } : [] }));
  await store.dispatch(refreshWorkspace());
  assert.equal(store.getState().workspace.dashboardData.error, null);
  assert.equal(store.getState().workspace.dashboardData.data.totalBooks, 3);
});

test('logout discards catalog and dashboard refresh responses from the previous session', async () => {
  const catalog = deferred();
  const dashboard = deferred();
  setWorkspaceGet((url) => url === dashboardUrl ? dashboard.promise : catalog.promise);
  const store = createStore({ create: async () => ({ data: { id: 4 } }) });
  await store.dispatch(saveBook({ payload: {} }));
  assert.equal(store.getState().workspace.dashboardData.loading, true);
  assert.equal(store.getState().workspace.books.loading, true);
  store.dispatch(resetWorkspace());
  const emptyWorkspace = store.getState().workspace;
  catalog.resolve({ data: [{ id: 4 }] });
  dashboard.resolve({ data: { totalBooks: 4 } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(store.getState().workspace, emptyWorkspace);
});
