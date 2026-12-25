'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const loadModule = require('./helpers/load-module');

test('database config defaults to localhost:1000 readvibe and isolates test env from Neon', () => {
  const prevNeon = process.env.NEON_DATABASE_URL;
  const prevDbUrl = process.env.DATABASE_URL;
  const prevPort = process.env.DB_PORT;
  const prevName = process.env.DB_NAME;
  const prevTest = process.env.DB_NAME_TEST;
  try {
    delete process.env.NEON_DATABASE_URL;
    delete process.env.DATABASE_URL;
    delete process.env.DB_PORT;
    delete process.env.DB_NAME;
    delete process.env.DB_NAME_TEST;
    const { resolveDbConfig } = require('../config/database.js');
    const local = resolveDbConfig('development');
    assert.equal(local.port, 1000);
    assert.equal(local.database, 'readvibe');
    assert.equal(local.username, 'postgres');

    process.env.NEON_DATABASE_URL = 'postgresql://user:pass@ep-demo.neon.tech/neondb?sslmode=require';
    const neon = resolveDbConfig('development');
    assert.equal(neon.url, process.env.NEON_DATABASE_URL);
    assert.equal(neon.dialectOptions.ssl.require, true);

    const testCfg = resolveDbConfig('test');
    assert.equal(testCfg.url, undefined);
    assert.equal(testCfg.database, 'readvibe_test');
    assert.equal(testCfg.port, 1000);

    process.env.NEON_DATABASE_URL = 'your_neon_placeholder_url';
    const fallback = resolveDbConfig('development');
    assert.equal(fallback.url, undefined);
    assert.equal(fallback.database, 'readvibe');
  } finally {
    if (prevNeon === undefined) delete process.env.NEON_DATABASE_URL;
    else process.env.NEON_DATABASE_URL = prevNeon;
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
    if (prevPort === undefined) delete process.env.DB_PORT;
    else process.env.DB_PORT = prevPort;
    if (prevName === undefined) delete process.env.DB_NAME;
    else process.env.DB_NAME = prevName;
    if (prevTest === undefined) delete process.env.DB_NAME_TEST;
    else process.env.DB_NAME_TEST = prevTest;
  }
});

test('pagination rejects limit > 100 and includes both canonical and legacy keys', () => {
  const { ErrorCodes } = loadModule(path.resolve(__dirname, '../src/contracts/error-codes.js'));
  const { AppError } = loadModule(path.resolve(__dirname, '../src/errors/app-error.js'), {
    '../contracts/error-codes': { ErrorCodes },
  });
  const constants = loadModule(path.resolve(__dirname, '../src/constants/index.js'));
  const { parsePagination, buildPaginationMeta } = loadModule(
    path.resolve(__dirname, '../src/utils/pagination.js'),
    {
      '../errors/app-error': { AppError },
      '../contracts/error-codes': { ErrorCodes },
      '../constants': constants,
    }
  );
  assert.throws(() => parsePagination({ limit: '101' }), (err) => err.statusCode === 400 && err.errorCode === 'VALIDATION_ERROR');
  assert.throws(() => parsePagination({ page: '0' }), (err) => err.statusCode === 400);

  const parsed = parsePagination({ page: '2', limit: '25' });
  assert.deepEqual({ ...parsed }, { page: 2, limit: 25, offset: 25 });

  const meta = buildPaginationMeta(60, 2, 25);
  assert.equal(meta.page, 2);
  assert.equal(meta.limit, 25);
  assert.equal(meta.total, 60);
  assert.equal(meta.currentPage, 2);
  assert.equal(meta.itemsPerPage, 25);
  assert.equal(meta.totalItems, 60);
  assert.equal(meta.totalPages, 3);
  assert.equal(meta.hasNextPage, true);
  assert.equal(meta.hasPrevPage, true);
});

test('exported OpenAPI spec covers 62 paths with valid schemas and security', () => {
  const doc = require('../docs/openapi.json');
  assert.equal(doc.openapi, '3.1.0');
  const paths = Object.keys(doc.paths);
  assert.equal(paths.length, 62);
  assert.ok(doc.paths['/api/health'].get.responses['200']);
  assert.deepEqual(doc.paths['/api/health'].get.security, []);
  assert.ok(doc.paths['/api/monitoring'].get.responses['403']);
  assert.ok(doc.paths['/api/activities'].get.responses['403']);
  assert.ok(doc.paths['/api/books'].post.requestBody);
  assert.ok(doc.paths['/api/auth/login'].post.requestBody);
  assert.ok(doc.paths['/api/recommendations'].post.requestBody);
  assert.ok(doc.paths['/api/reading/{id}/vibecard'].get);
  assert.ok(doc.paths['/api/wishlists/public/{userId}'].get);
  assert.ok(doc.paths['/api/members/{id}/status'].put.requestBody);
  assert.ok(doc.paths['/api/moderation/reviews/{id}'].put.requestBody);
  assert.ok(doc.paths['/api/staff/{id}/role'].put.requestBody);
});
