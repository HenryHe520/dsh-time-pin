// Projection-registry compatibility: `node --test tests/projection.test.mjs`.
//
// Covers the 0.2.2-rc.5 (synchronous register + per-key read) and
// 0.3.0-rc.1 (promise handle + handle read) shapes without the Harness packages.
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isThenableRegistration,
  readProjectionState,
  trackProjectionRegistration,
} from '../lib/core/projection.js';
import { PROJECTION_KEY } from '../lib/core/fold.js';

/** Let queued promise callbacks run. */
const flush = () => new Promise((resolve) => setImmediate(resolve));

const SESSION = { id: 'session-1' };
const STATE = { restricted: true, asOf: 'ce:2000-01-01' };

test('isThenableRegistration distinguishes both DSH registration shapes', () => {
  assert.equal(isThenableRegistration(Promise.resolve({})), true);
  assert.equal(isThenableRegistration({ then: () => {} }), true);
  assert.equal(isThenableRegistration(undefined), false);
  assert.equal(isThenableRegistration(null), false);
  // 0.2.2-rc.5 returns a disposer/handle synchronously; neither is thenable.
  assert.equal(isThenableRegistration(() => {}), false);
  assert.equal(isThenableRegistration({ stateOf: () => STATE }), false);
});

test('DSH 0.2.2-rc.5: synchronous registration falls back to the per-key read', async () => {
  const registry = {
    stateOf: (session, key) => (session === SESSION && key === PROJECTION_KEY ? STATE : undefined),
  };
  const holder = trackProjectionRegistration(() => {}, () => assert.fail('must not reject'));
  await flush();
  assert.equal(holder.handle, null);
  assert.deepEqual(readProjectionState(registry, holder, SESSION, PROJECTION_KEY), STATE);
});

test('DSH 0.3.0-rc.1: a promise registration resolves to a handle-read path', async () => {
  const registry = {
    // The deprecated fallback must not be reached once the handle is live.
    stateOf: () => assert.fail('handle read must win'),
  };
  const handle = { stateOf: (session) => (session === SESSION ? STATE : undefined) };
  const holder = trackProjectionRegistration(Promise.resolve(handle), () => assert.fail('must not reject'));
  await flush();
  assert.equal(holder.handle, handle);
  assert.deepEqual(readProjectionState(registry, holder, SESSION, PROJECTION_KEY), STATE);
});

test('a rejected registration is reported and reads fall back safely', async () => {
  const rejection = new Error('bad state schema');
  let reported = null;
  const holder = trackProjectionRegistration(Promise.reject(rejection), (error) => {
    reported = error;
  });
  await flush();
  assert.equal(reported, rejection);
  assert.equal(holder.handle, null);
  assert.equal(readProjectionState({ stateOf: () => undefined }, holder, SESSION, PROJECTION_KEY), undefined);
});

test('reads never throw: missing session, missing registry, throwing handle', () => {
  const throwing = { handle: { stateOf: () => { throw new Error('disposed'); } } };
  assert.equal(readProjectionState({}, throwing, SESSION, PROJECTION_KEY), undefined);
  assert.equal(readProjectionState(null, { handle: null }, SESSION, PROJECTION_KEY), undefined);
  assert.equal(readProjectionState({}, { handle: null }, null, PROJECTION_KEY), undefined);
  assert.equal(readProjectionState({ stateOf: () => { throw new Error('not registered'); } }, { handle: null }, SESSION, PROJECTION_KEY), undefined);
});

test('a non-object resolved handle is ignored rather than used as a reader', async () => {
  const holder = trackProjectionRegistration(Promise.resolve('handle'), () => assert.fail('must not reject'));
  await flush();
  assert.equal(holder.handle, null);
  const registry = { stateOf: () => STATE };
  assert.deepEqual(readProjectionState(registry, holder, SESSION, PROJECTION_KEY), STATE);
});
