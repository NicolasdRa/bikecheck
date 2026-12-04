// PRD §11 steps 2-7 via the API route functions; alice and bob hold 0 SOL, so passing also proves the flows are gasless.
// --conditions=react-server (package.json) lets tsx import the `server-only` modules.

import { getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { Keypair, LAMPORTS_PER_SOL, SystemProgram, sendAndConfirmTransaction, Transaction } from '@solana/web3.js';
import { type Bike, getBike } from '../lib/bike';
import { sleep } from '../lib/config';
import { frameTitle } from '../lib/frame';
import { buildStolen, buildTransfer, connection, register, registry, submit } from '../lib/server';

let failed = 0;
function check(name: string, ok: boolean, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failed++;
}
async function error(fn: () => Promise<unknown>) {
  try {
    await fn();
    return null;
  } catch (e) {
    return e as Error & { status?: number };
  }
}
const toB64 = (tx: Transaction) =>
  tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64');
const parse = (b64: string) => Transaction.from(Buffer.from(b64, 'base64'));
let lastSubmitted: { tx: string; ticket: string } | null = null;
async function signAndSubmit(built: { tx: string; ticket: string }, signer: Keypair) {
  const tx = parse(built.tx);
  tx.partialSign(signer);
  lastSubmitted = { tx: toB64(tx), ticket: built.ticket };
  return submit(lastSubmitted);
}

const alice = Keypair.generate();
const bob = Keypair.generate();
const aliceAddr = alice.publicKey.toBase58();
const bobAddr = bob.publicKey.toBase58();
const c = connection();
const reg = registry().publicKey;

const balance = await c.getBalance(reg);
if (balance < 0.05 * LAMPORTS_PER_SOL) {
  console.log(
    `Registry ${reg.toBase58()} has ${balance / LAMPORTS_PER_SOL} SOL. Fund it at https://faucet.solana.com and run again.`,
  );
  process.exit(1);
}

const frame = `E2E-${Date.now().toString(36).toUpperCase()}`;
const { mint } = await frameTitle(frame, reg);
const mintStr = mint.toBase58();
console.log(`frame ${frame} -> mint ${mintStr}`);

type Title = Extract<Bike, { exists: true }>;
// Polls for up to 5 s (the acceptance window), which also tolerates RPC lag right after a transaction.
async function expectBike(name: string, ok: (b: Title) => boolean): Promise<Title | null> {
  let bike: Bike = { exists: false };
  for (const end = Date.now() + 5000; ; await sleep(500)) {
    bike = await getBike(c, mint, reg);
    if ((bike.exists && ok(bike)) || Date.now() > end) break;
  }
  check(
    name,
    bike.exists && ok(bike),
    bike.exists ? `status=${bike.status} owners=${bike.ownersCount} owner=${bike.owner}` : 'not found',
  );
  return bike.exists ? bike : null;
}

await register({ frame, make: 'Gazelle', model: 'Ultimate C8', color: 'Blue', owner: aliceAddr });
await expectBike(
  '2 register to alice: registered, owner alice, 1 owner',
  (b) => b.status === 'registered' && b.owner === aliceAddr && b.ownersCount === 1 && b.make === 'Gazelle',
);

const dup = await error(() =>
  register({ frame: frame.toLowerCase().replace('-', ' '), make: 'X', model: 'Y', color: 'Z', owner: bobAddr }),
);
check('3 duplicate frame (typed differently) refused', dup?.status === 409, dup?.message);

const aliceAta = getAssociatedTokenAddressSync(mint, alice.publicKey, false, TOKEN_2022_PROGRAM_ID);
await signAndSubmit(await buildTransfer({ mint: mintStr, from: aliceAddr, to: bobAddr }), alice);
await expectBike('4 transfer alice->bob: owner bob, 2 owners', (b) => b.owner === bobAddr && b.ownersCount === 2);
check('4b alice token account closed after transfer', (await c.getAccountInfo(aliceAta)) === null);

await signAndSubmit(await buildStolen({ mint: mintStr, owner: bobAddr, stolen: true }), bob);
await expectBike('5a bob reports stolen: status stolen', (b) => b.status === 'stolen');
const refused = await error(() => buildTransfer({ mint: mintStr, from: bobAddr, to: aliceAddr }));
check('5b transfer bob->alice refused while stolen', refused?.status === 409, refused?.message);

await signAndSubmit(await buildStolen({ mint: mintStr, owner: bobAddr, stolen: false }), bob);
const recovered = await expectBike('6 bob reports recovered: status registered', (b) => b.status === 'registered');

const unknown = await getBike(c, (await frameTitle(`NOPE${Date.now()}`, reg)).mint, reg);
check('7 unknown frame: not registered', !unknown.exists);

// Squatting: SOL sent to a frame's address before registration must not block it.
const squatFrame = `${frame}-SQ`;
const squatMint = (await frameTitle(squatFrame, reg)).mint;
await sendAndConfirmTransaction(
  c,
  new Transaction().add(
    SystemProgram.transfer({ fromPubkey: reg, toPubkey: squatMint, lamports: LAMPORTS_PER_SOL / 1000 }),
  ),
  [registry()],
  { commitment: 'confirmed' },
);
const squat = await error(() =>
  register({ frame: squatFrame, make: 'Gazelle', model: 'Ultimate C8', color: 'Red', owner: aliceAddr }),
);
let squatted: Bike = { exists: false };
// Retry: by now this run has used up much of the public devnet RPC's per-connection budget.
for (let tries = 0; tries < 5; tries++) {
  squatted = await getBike(c, squatMint, reg).catch(async () => {
    await sleep(3000);
    return { exists: false as const };
  });
  if (squatted.exists) break;
}
check(
  '8 pre-funded frame address still registers',
  !squat && squatted.exists && squatted.owner === aliceAddr,
  squat?.message,
);

const kinds = recovered?.history.map((h) => h.kind).join(',');
check('history classified', kinds === 'register,register-meta,transfer,stolen,recovered', kinds);

const unsigned = await error(async () => submit(await buildTransfer({ mint: mintStr, from: bobAddr, to: aliceAddr })));
check('submit without owner signature refused', unsigned?.status === 400, unsigned?.message);
const tampered = await error(async () => {
  const built = await buildTransfer({ mint: mintStr, from: bobAddr, to: aliceAddr });
  const tx = parse(built.tx);
  // The last instruction is the memo; changing any byte of the message must void the ticket.
  const memoIx = tx.instructions.at(-1);
  if (!memoIx) throw new Error('The built transaction has no instructions.');
  memoIx.data = Buffer.from('bikecheck:tampered');
  tx.partialSign(bob);
  return submit({ tx: toB64(tx), ticket: built.ticket });
});
check('submit of a modified transaction refused', tampered?.status === 400, tampered?.message);
// Tickets are reusable by design: a replay re-creates the identical transaction, which Solana drops as already processed.
if (!lastSubmitted) throw new Error('No submit was recorded.');
const last = lastSubmitted;
const replay = await error(() => submit(last));
check('replayed submit does not run twice', replay?.status === 400, replay?.message);

// Each transfer creates the recipient's token account and closes the sender's, so only fees should leave the registry.
const before = await c.getBalance(reg);
await signAndSubmit(await buildTransfer({ mint: mintStr, from: bobAddr, to: aliceAddr }), bob);
await signAndSubmit(await buildTransfer({ mint: mintStr, from: aliceAddr, to: bobAddr }), alice);
const spent = before - (await c.getBalance(reg));
check('transfer loop bob->alice->bob costs the registry only fees', spent <= 2 * 2 * 5000, `${spent} lamports`);
await expectBike(
  'owner count and history after loop',
  (b) =>
    b.owner === bobAddr &&
    b.ownersCount === 4 &&
    b.history.map((h) => h.kind).join(',') === 'register,register-meta,transfer,stolen,recovered,transfer,transfer',
);

const [balAlice, balBob] = await Promise.all([c.getBalance(alice.publicKey), c.getBalance(bob.publicKey)]);
check('gasless: alice and bob still hold 0 SOL', balAlice === 0 && balBob === 0);

console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
