const test = require('node:test');
const assert = require('node:assert/strict');
const createQaApi = require('./helpers/qa-api');

test('feature completeness: catalog atomicity, matcher validation, moderation and wishlist priorities', {
  skip: process.env.RUN_CRUD_DB_TESTS !== '1', timeout: 120000,
}, async (t) => {
  const qa = await createQaApi();
  t.after(qa.close);
  const tokens = {};
  const api = async (method, route, body, role) => {
    const response = await fetch(`${qa.baseUrl}/api${route}`, {
      method, headers: { 'Content-Type': 'application/json', ...(role ? { Authorization: `Bearer ${tokens[role]}` } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, ...(await response.json()) };
  };
  for (const [role, account] of Object.entries(qa.accounts)) {
    tokens[role] = (await api('POST', '/auth/login', account)).data.token;
  }
  const mood = (await api('POST', '/moods', { name: 'Atomic mood', color: '#123456' }, 'admin')).data;
  const otherMood = (await api('POST', '/moods', { name: 'Other mood', color: '#654321' }, 'admin')).data;
  const book = (await api('POST', '/books', { title: 'Original book', moodIds: [mood.id], stock: 1 }, 'admin')).data;

  await t.test('malformed matcher input returns 400 instead of 500 or unrelated recommendations', async () => {
    for (const body of [
      { moodTags: 'calm' }, { moodTags: {} }, { moodTags: [42] }, { moodTags: [null] },
      { moodTags: [' '] }, { moodTags: null, queryText: 'calm' },
      ...[42, [], {}, null].map(queryText => ({ moodTags: ['Calm'], queryText })),
    ]) {
      const result = await api('POST', '/recommendations/match', body);
      assert.equal(result.status, 400, JSON.stringify(body));
      assert.equal(result.error.code, 'VALIDATION_ERROR');
    }
    for (const body of [{ moodTags: ['Calm'] }, { queryText: 'Bacaan yang tenang' }]) {
      assert.equal((await api('POST', '/recommendations/match', body)).status, 200);
    }
  });

  await t.test('failed book creation leaves no book or partial mood relations', async () => {
    const result = await api('POST', '/books', { title: 'Must roll back', moodIds: [mood.id, 2147483647] }, 'admin');
    assert.ok(result.status >= 400);
    assert.equal(await qa.db.book.count({ where: { title: 'Must roll back' } }), 0);
  });

  await t.test('failed book update preserves metadata and previous mood relations', async () => {
    const result = await api('PUT', `/books/${book.id}`, { title: 'Must not persist', moodIds: [otherMood.id, 2147483647] }, 'admin');
    assert.ok(result.status >= 400);
    const persisted = (await api('GET', `/books/${book.id}`)).data;
    assert.equal(persisted.title, 'Original book');
    assert.deepEqual(persisted.moods.map(item => item.id), [mood.id]);
  });

  await t.test('database failure after writes rolls back the book and every mood relation', async () => {
    await qa.db.sequelize.query('ALTER TABLE book_moods ADD CONSTRAINT qa_block_mood CHECK ("moodTagId" <> :moodId)', { replacements: { moodId: otherMood.id } });
    try {
      const created = await api('POST', '/books', { title: 'Database rollback book', moodIds: [mood.id, otherMood.id] }, 'admin');
      assert.ok(created.status >= 400);
      assert.equal(await qa.db.book.count({ where: { title: 'Database rollback book' } }), 0);
      const updated = await api('PUT', `/books/${book.id}`, { title: 'Database rollback title', moodIds: [otherMood.id] }, 'admin');
      assert.ok(updated.status >= 400);
      const persisted = (await api('GET', `/books/${book.id}`)).data;
      assert.equal(persisted.title, 'Original book');
      assert.deepEqual(persisted.moods.map(item => item.id), [mood.id]);
    } finally {
      await qa.db.sequelize.query('ALTER TABLE book_moods DROP CONSTRAINT qa_block_mood');
    }
  });

  await t.test('invalid mood relation shapes are rejected before persisting', async () => {
    for (const moodIds of ['invalid', {}, [true], [null], [-1], [1.5], [mood.id, String(mood.id)]]) {
      const result = await api('POST', '/books', { title: 'Invalid relations', moodIds }, 'admin');
      assert.equal(result.status, 400, JSON.stringify(moodIds));
    }
    assert.equal(await qa.db.book.count({ where: { title: 'Invalid relations' } }), 0);
    const result = await api('PUT', `/books/${book.id}`, { moodIds: [] }, 'admin');
    assert.equal(result.status, 200);
    assert.deepEqual(result.data.moods, []);
  });

  await t.test('finishing again preserves reported/rejected review decisions, spoiler flag and private notes', async () => {
    const finished = await api('POST', '/reading/finish', {
      bookId: book.id, publicReview: 'Review for moderation', privateNote: 'Owner only', isSpoiler: true,
    }, 'member');
    const id = finished.data.id;
    assert.equal((await api('POST', `/reviews/${id}/report`, { reason: 'Contains spoilers' }, 'other')).status, 200);
    for (const status of ['Flagged', 'Rejected']) {
      if (status === 'Rejected') assert.equal((await api('PATCH', `/moderation/reviews/${id}`, { status, reason: 'Spoiler confirmed' }, 'admin')).status, 200);
      assert.equal((await api('POST', '/reading/finish', { bookId: book.id, currentPage: 10 }, 'member')).status, 200);
      const row = await qa.db.reading_activity.findByPk(id);
      assert.equal(row.moderationStatus, status);
      assert.equal(row.isSpoiler, true);
      assert.equal(row.privateNote, 'Owner only');
      const reviews = await api('GET', `/reviews/book/${book.id}`);
      assert.ok(!reviews.data.some(item => item.id === id));
    }
    await api('POST', '/reading/finish', { bookId: book.id, isSpoiler: false }, 'member');
    assert.equal((await qa.db.reading_activity.findByPk(id)).isSpoiler, false);
  });

  await t.test('wishlist intelligence returns per-book and aggregate High/Medium/Low demand with existing filters', async () => {
    const category = (await api('POST', '/categories', { name: 'Priority category' }, 'admin')).data;
    const wanted = (await api('POST', '/books', { title: 'Priority book', stock: 1, genreId: category.id }, 'admin')).data;
    const wishlistIds = [];
    for (const [role, priority] of [['admin', 'High'], ['librarian', 'Medium'], ['member', 'High'], ['other', 'Low']]) {
      const created = await api('POST', '/wishlists', { bookId: wanted.id, priority }, role);
      assert.equal(created.status, 201);
      wishlistIds.push(created.data.id);
    }
    let result = await api('GET', `/analytics/wishlist-intelligence?genreId=${category.id}&period=all`, undefined, 'admin');
    assert.equal(result.status, 200);
    assert.equal(result.data.totalDemand, 4);
    assert.deepEqual(result.data.priorityBreakdown, { High: 2, Medium: 1, Low: 1 });
    assert.deepEqual(result.data.rows[0].priorityBreakdown, result.data.priorityBreakdown);
    assert.equal(result.data.stockDeficit, 3);
    await qa.db.wishlist.update({ createdAt: new Date(Date.now() - 31 * 86400000) }, { where: { id: wishlistIds[0] }, silent: true });
    result = await api('GET', `/analytics/wishlist-intelligence?genreId=${category.id}&period=30`, undefined, 'admin');
    assert.deepEqual(result.data.priorityBreakdown, { High: 1, Medium: 1, Low: 1 });
    assert.equal(result.data.totalDemand, 3);
    result = await api('GET', '/analytics/wishlist-intelligence?genreId=2147483647', undefined, 'admin');
    assert.deepEqual(result.data.priorityBreakdown, { High: 0, Medium: 0, Low: 0 });
    assert.deepEqual(result.data.rows, []);
  });
});
