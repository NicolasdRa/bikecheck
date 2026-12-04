// Registers the two slide bikes (one green, one reported stolen) and prints their real on-chain status; safe to re-run.
// --conditions=react-server (package.json) lets tsx import the `server-only` modules.
import { createHash } from 'node:crypto';
import { Keypair, LAMPORTS_PER_SOL, Transaction } from '@solana/web3.js';
import { getBike } from '../lib/bike';
import { frameTitle } from '../lib/frame';
import { buildStolen, connection, register, registry, submit } from '../lib/server';

const registryKey = registry().publicKey;
const appUrl = process.env.APP_URL ?? 'https://bike-checked.vercel.app';
const c = connection();

// Derived from the registry secret, so a re-run gets the same owner and can finish a half-done setup.
const ownerFor = (frame: string) =>
  Keypair.fromSeed(
    createHash('sha256').update('bikecheck:demo-owner:').update(registry().secretKey).update(frame).digest(),
  );

async function demoBike({
  frame,
  make,
  model,
  color,
  stolen,
}: {
  frame: string;
  make: string;
  model: string;
  color: string;
  stolen: boolean;
}) {
  const owner = ownerFor(frame);
  const { mint } = await frameTitle(frame, registryKey);
  let bike = await getBike(c, mint, registryKey);
  if (!bike.exists) {
    await register({ frame, make, model, color, owner: owner.publicKey.toBase58() });
    bike = await getBike(c, mint, registryKey);
  }
  if (stolen && bike.exists && bike.status === 'registered' && bike.owner === owner.publicKey.toBase58()) {
    const built = await buildStolen({ mint: mint.toBase58(), owner: owner.publicKey.toBase58(), stolen: true });
    const tx = Transaction.from(Buffer.from(built.tx, 'base64'));
    tx.partialSign(owner);
    const result = await submit({
      tx: tx.serialize({ requireAllSignatures: false }).toString('base64'),
      ticket: built.ticket,
    });
    if (result instanceof Response) console.log(`  freeze sent but not confirmed yet; run again to check`);
    bike = await getBike(c, mint, registryKey);
  }
  const status = bike.exists ? bike.status : 'NOT REGISTERED';
  console.log(`${status.padEnd(14)} frame ${frame}  ${appUrl}/bike/${mint.toBase58()}`);
}

if ((await c.getBalance(registryKey)) < 0.05 * LAMPORTS_PER_SOL) {
  console.log(`Registry ${registryKey.toBase58()} is low on SOL. Fund it at https://faucet.solana.com and run again.`);
  process.exit(1);
}
await demoBike({ frame: 'DEMO-GAZELLE-0001', make: 'Gazelle', model: 'Ultimate C8', color: 'Blue', stolen: false });
await demoBike({ frame: 'DEMO-CUBE-0002', make: 'Cube', model: 'Kathmandu Hybrid', color: 'Grey', stolen: true });
