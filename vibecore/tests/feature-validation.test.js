const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./helpers/load-module');
const source = (file) => path.join(__dirname, '../src/modules', file);
const { validateRecommendationQuery } = load(source('recommendations/recommendation.validator.js'));
const { validateBookPayload, validateBookUpdatePayload } = load(source('books/book.validator.js'), {
  './book.metadata': load(source('books/book.metadata.js')),
});

test('matcher accepts mood-only and text-only requests and rejects empty input', () => {
  for (const body of [{ moodTags: ['Calm'] }, { queryText: 'Bacaan reflektif' }, { moodTags: [], queryText: 'Tenang' }]) {
    assert.equal(validateRecommendationQuery({ body }), null);
  }
  for (const body of [{}, { moodTags: [] }, { queryText: '  ' }]) assert.ok(validateRecommendationQuery({ body }));
});

test('matcher rejects invalid body and input types without throwing', () => {
  for (const body of [null, undefined, [], 'calm', { moodTags: {} }, { moodTags: 'Calm' }, { moodTags: [false] }, { moodTags: [null] }, { moodTags: [' '] }, { moodTags: null, queryText: 'Calm' }, { queryText: 42 }, { queryText: null }]) {
    assert.ok(validateRecommendationQuery({ body }));
  }
});

test('book mood relations accept optional, empty and legacy string IDs', () => {
  for (const validate of [validateBookPayload, validateBookUpdatePayload]) {
    for (const moodIds of [undefined, [], [1, 2], ['1', '2'], [2147483647]]) {
      assert.equal(validate({ body: { title: 'Book', moodIds } }), null);
    }
  }
});

test('book mood relations reject malformed, duplicate and out-of-range IDs', () => {
  for (const validate of [validateBookPayload, validateBookUpdatePayload]) {
    for (const moodIds of [null, {}, '1', [true], [null], [0], [-1], [1.2], ['1.2'], ['1x'], [2147483648], [1, '1']]) {
      assert.ok(validate({ body: { title: 'Book', moodIds } }), JSON.stringify(moodIds));
    }
  }
});
