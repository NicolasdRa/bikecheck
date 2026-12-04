import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { test } from 'node:test';
import { Keypair, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';
import { MEMO_PROGRAM_ID, PROOF_TTL_S, proofMessage } from './config';
import { proofValid, readTicket, registry, ticketMac } from './server';

process.env.REGISTRY_SECRET_KEY = JSON.stringify(Array.from(Keypair.generate().secretKey));

const memoTx = (text: string, blockhash: string) =>
  new Transaction({ feePayer: registry().publicKey, blockhash, lastValidBlockHeight: 1 }).add(
    new TransactionInstruction({ programId: MEMO_PROGRAM_ID, keys: [], data: Buffer.from(text) }),
  );

test('a ticket is valid only for the exact message and until it expires', () => {
  const blockhash = Keypair.generate().publicKey.toBase58();
  const tx = memoTx('bikecheck:test', blockhash);
  const ticketFor = (expires: number) => {
    const payload = Buffer.from(JSON.stringify({ mint: 'm', blockhash, lastValidBlockHeight: 1, expires })).toString(
      'base64url',
    );
    return `${payload}.${ticketMac(tx, payload)}`;
  };
  const fresh = ticketFor(Date.now() + 60_000);
  assert.equal(readTicket(tx, fresh)?.mint, 'm');
  assert.equal(readTicket(memoTx('bikecheck:changed', blockhash), fresh), null);
  assert.equal(readTicket(tx, ticketFor(Date.now() - 1)), null);
  assert.equal(readTicket(tx, `${fresh.split('.')[0]}.AAAA`), null);
  assert.equal(readTicket(tx, undefined), null);
});

test('a seller proof needs the owner signature and a fresh time', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const owner = new PublicKey(Buffer.from(publicKey.export({ format: 'jwk' }).x as string, 'base64url')).toBase58();
  const mint = Keypair.generate().publicKey.toBase58();
  const proofAt = (t: number) => sign(null, Buffer.from(proofMessage(mint, t)), privateKey).toString('base64url');
  const now = Math.floor(Date.now() / 1000);

  assert.equal(proofValid(mint, owner, proofAt(now), String(now)), true);
  const old = now - PROOF_TTL_S - 1;
  assert.equal(proofValid(mint, owner, proofAt(old), String(old)), false);
  assert.equal(proofValid(mint, Keypair.generate().publicKey.toBase58(), proofAt(now), String(now)), false);
  assert.equal(proofValid(Keypair.generate().publicKey.toBase58(), owner, proofAt(now), String(now)), false);
  assert.equal(proofValid(mint, owner, 'not-a-signature', String(now)), false);
});
