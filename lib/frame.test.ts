import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Keypair } from '@solana/web3.js';
import { frameTitle } from './frame';

test('frame variants map to the same hash and mint', async () => {
  const registry = Keypair.generate().publicKey;
  const [a, b, c] = await Promise.all(['wbk 1234-ab', 'WBK1234AB', 'wbk-1234-AB'].map((f) => frameTitle(f, registry)));
  assert.equal(a.normalized, 'WBK1234AB');
  assert.match(a.hash, /^[0-9a-f]{64}$/);
  assert.equal(a.hash, b.hash);
  assert.equal(a.hash, c.hash);
  assert.ok(a.mint.equals(b.mint) && a.mint.equals(c.mint));
  assert.notEqual((await frameTitle('WBK1234AC', registry)).hash, a.hash);
});
