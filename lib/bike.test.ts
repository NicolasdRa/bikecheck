import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classify } from './bike';
import { MEMO } from './config';

test('history events are labelled from registry memos only', () => {
  assert.equal(classify(`${MEMO.register}abc`, true, null).kind, 'register');
  assert.equal(classify(MEMO.registerMeta, true, null).kind, 'register-meta');
  assert.equal(classify(MEMO.transfer, true, null).kind, 'transfer');
  assert.equal(classify(MEMO.stolen, true, null).kind, 'stolen');
  assert.equal(classify(MEMO.recovered, true, null).kind, 'recovered');
  assert.equal(classify(`${MEMO.edit}color`, true, null).label, 'Details changed: color (by registry)');
  // Anyone can attach memo text to their own transaction, so it must not label an event.
  assert.equal(classify(MEMO.transfer, false, null).kind, 'unrecognized');
  assert.equal(classify(null, true, null).kind, 'unrecognized');
});
