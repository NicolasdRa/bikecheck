import 'server-only';
import { createHash, createHmac, createPublicKey, timingSafeEqual, verify } from 'node:crypto';
import {
  AuthorityType,
  createAssociatedTokenAccountIdempotentInstruction,
  createCloseAccountInstruction,
  createFreezeAccountInstruction,
  createInitializeMetadataPointerInstruction,
  createInitializeMintInstruction,
  createMintToInstruction,
  createSetAuthorityInstruction,
  createThawAccountInstruction,
  createTransferCheckedInstruction,
  ExtensionType,
  getAssociatedTokenAddressSync,
  getMintLen,
  LENGTH_SIZE,
  TOKEN_2022_PROGRAM_ID,
  TYPE_SIZE,
} from '@solana/spl-token';
import {
  createInitializeInstruction,
  createUpdateFieldInstruction,
  pack,
  type TokenMetadata,
} from '@solana/spl-token-metadata';
import {
  type AccountInfo,
  Connection,
  Keypair,
  PublicKey,
  SendTransactionError,
  SystemProgram,
  sendAndConfirmTransaction,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { type Bike, getBike, getHolder, hasDetails, isGenuineTitle, metadataOf } from './bike';
import {
  MEMO,
  MEMO_PROGRAM_ID,
  PROOF_TTL_S,
  PUBLIC_RPC_URL,
  proofMessage,
  REGISTRY_KEY,
  SHOP_NAME,
  SYMBOL,
  sleep,
} from './config';
import { FRAME_RULE, frameTitle, isValidFrame, seedFor } from './frame';

type Ticket = { mint: string; blockhash: string; lastValidBlockHeight: number; expires: number };
type Store = {
  hits: Map<string, { count: number; reset: number }>;
  cache: Map<string, { at: number; bike: Bike }>;
  inflight: Map<string, Promise<Bike>>;
};
// On globalThis so `next dev` hot reloads don't wipe it. Per instance only: on Vercel this is a best-effort cache.
const shared = globalThis as { __bikecheck?: Store };
shared.__bikecheck ??= { hits: new Map(), cache: new Map(), inflight: new Map() };
const store = shared.__bikecheck;

const RATE_WINDOW_MS = 60_000;
// On Vercel another instance may still hold a pre-transaction entry, so a cached read is fresh only briefly.
const FRESH_MS = 3_000;
// How old a cached read may be when it bridges an RPC failure. Older data must fail closed.
const STALE_OK_MS = 60_000;
const CACHE_SWEEP_AGE_MS = 600_000;
// A blockhash expires after roughly 60-90 s anyway.
const TICKET_TTL_MS = 60_000;
const SWEEP_ABOVE = 500;
const CONFIRM_WAIT_MS = 20_000;

function sweep<V>(map: Map<string, V>, expired: (v: V) => boolean) {
  if (map.size > SWEEP_ABOVE) for (const [k, v] of map) if (expired(v)) map.delete(k);
}

let conn: Connection | undefined;
let reg: Keypair | undefined;
export const connection = () =>
  (conn ??= new Connection(process.env.RPC_URL || PUBLIC_RPC_URL, {
    commitment: 'confirmed',
    fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(15_000) }),
  }));
export function registry() {
  if (!reg) {
    let secret: number[];
    try {
      secret = JSON.parse(process.env.REGISTRY_SECRET_KEY ?? '');
    } catch {
      // No cause or snippet: the input is the secret key.
      throw new Error('REGISTRY_SECRET_KEY is missing or not valid JSON; run npm run setup');
    }
    const key = Keypair.fromSecretKey(Uint8Array.from(secret));
    // The browser derives every title address from NEXT_PUBLIC_REGISTRY; a mismatch would make all bikes read as unregistered.
    if (REGISTRY_KEY && !key.publicKey.equals(REGISTRY_KEY))
      throw new Error('NEXT_PUBLIC_REGISTRY does not match REGISTRY_SECRET_KEY; run npm run setup and rebuild');
    reg = key;
  }
  return reg;
}

export function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}

export async function handle(fn: () => Promise<unknown>) {
  try {
    const out = await fn();
    return out instanceof Response ? out : Response.json(out);
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status) return Response.json({ error: (e as Error).message }, { status });
    console.error(e);
    return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}

// Per minute per IP. Generous because a venue NAT puts everyone behind one address.
// tx: calls that make the registry build or pay for a transaction. light: reads and the submit relay.
const LIMITS = { tx: 30, light: 120 };

// ponytail: per-process memory. Assumes only Caddy reaches the app (bound to 127.0.0.1), so the right-most XFF hop is real.
export function rateLimit(headers: Headers, kind: keyof typeof LIMITS) {
  const ip = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || headers.get('x-real-ip') || 'local';
  const key = `${kind}:${ip}`;
  const now = Date.now();
  const hit = store.hits.get(key);
  if (!hit || hit.reset < now) {
    sweep(store.hits, (h) => h.reset < now);
    store.hits.set(key, { count: 1, reset: now + RATE_WINDOW_MS });
  } else if (++hit.count > LIMITS[kind]) fail(429, 'Too many requests. Please wait a minute.');
}

export async function readBody(req: Request) {
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Send a JSON object.');
  return body as Record<string, unknown>;
}

const digest = (s: string | Uint8Array) => createHash('sha256').update(s).digest();

export function checkAdmin(req: Request) {
  const key = process.env.ADMIN_KEY;
  if (!key || !timingSafeEqual(digest(req.headers.get('x-admin-key') ?? ''), digest(key)))
    fail(401, 'Wrong admin key.');
}

function keyOrNull(v: unknown) {
  try {
    return new PublicKey(String(v));
  } catch {
    return null;
  }
}

function parseKey(v: unknown, what: string) {
  return keyOrNull(v) ?? fail(400, `The ${what} address is not valid.`);
}

function cleanField(v: unknown, what: string) {
  const s = String(v ?? '')
    // biome-ignore lint/suspicious/noControlCharactersInRegex: removing control characters is the purpose
    .replace(/[\u0000-\u001f]/g, '')
    .trim();
  if (!s || s.length > 32) fail(400, `Enter a ${what} (1 to 32 characters).`);
  return s;
}

const memo = (msg: string, signer?: PublicKey) =>
  new TransactionInstruction({
    programId: MEMO_PROGRAM_ID,
    keys: signer ? [{ pubkey: signer, isSigner: true, isWritable: false }] : [],
    data: Buffer.from(msg),
  });

export async function cachedBike(mintStr: string): Promise<Bike> {
  const mint = keyOrNull(mintStr);
  if (!mint) return { exists: false };
  const key = mint.toBase58();
  const hit = store.cache.get(key);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.bike;
  const running = store.inflight.get(key);
  if (running) return running;

  const read: Promise<Bike> = getBike(connection(), mint, registry().publicKey)
    .then(
      (bike) => {
        // invalidate() drops the in-flight entry, so a read that started before a tx landed can't write old state back.
        if (store.inflight.get(key) === read) {
          const now = Date.now();
          sweep(store.cache, (e) => now - e.at > CACHE_SWEEP_AGE_MS);
          store.cache.set(key, { at: now, bike });
        }
        return bike;
      },
      (e) => {
        // Bridge short RPC hiccups only; older data must fail closed rather than show an outdated owner or status.
        const last = store.cache.get(key);
        if (!last || Date.now() - last.at > STALE_OK_MS) throw e;
        console.error(e);
        return last.bike.exists ? { ...last.bike, stale: true as const } : last.bike;
      },
    )
    .finally(() => {
      if (store.inflight.get(key) === read) store.inflight.delete(key);
    });
  store.inflight.set(key, read);
  return read;
}

function invalidate(mint: string) {
  store.cache.delete(mint);
  store.inflight.delete(mint);
}

const BLOCKED = 'This frame’s address is used by another program.';
const MINT_LEN = getMintLen([ExtensionType.MetadataPointer]);
const rentFor = (meta: TokenMetadata) =>
  connection().getMinimumBalanceForRentExemption(MINT_LEN + TYPE_SIZE + LENGTH_SIZE + pack(meta).length);

export async function register(input: Record<string, unknown>) {
  const r = registry().publicKey;
  const { normalized, hash, mint } = await frameTitle(String(input.frame ?? ''), r);
  if (!isValidFrame(normalized)) fail(400, FRAME_RULE);
  const make = cleanField(input.make, 'make');
  const model = cleanField(input.model, 'model');
  const color = cleanField(input.color, 'color');
  const owner = parseKey(input.owner, 'owner wallet');
  if (!PublicKey.isOnCurve(owner.toBytes())) fail(400, 'The owner must be a normal wallet address.');

  const meta: TokenMetadata = {
    mint,
    updateAuthority: r,
    name: `BikeCheck ${make} ${model}`.slice(0, 32),
    symbol: SYMBOL,
    uri: '',
    additionalMetadata: [
      ['frameHash', hash],
      ['make', make],
      ['model', model],
      ['color', color],
      ['registeredAt', new Date().toISOString().slice(0, 10)],
      ['verifiedBy', SHOP_NAME],
    ],
  };
  await createOrResume(meta, owner, hash);
  await writeFields(meta);
  invalidate(mint.toBase58());
  return { mint: mint.toBase58() };
}

// Creates the title, or accepts an existing one that an earlier, unfinished run of this same registration created.
async function createOrResume(meta: TokenMetadata, owner: PublicKey, hash: string) {
  const c = connection();
  const existing = await c.getAccountInfo(meta.mint, 'confirmed');
  // Anyone can send SOL to the derived address; an empty system account there is still ours to set up.
  const prefunded = !!existing?.owner.equals(SystemProgram.programId) && existing.data.length === 0;
  if (existing && !prefunded) return assertResumable(existing, meta, owner);
  try {
    await createTitle(meta, owner, hash, existing?.lamports ?? 0);
  } catch (e) {
    // The first transaction may have landed even though confirming it failed.
    const landed = await c.getAccountInfo(meta.mint, 'confirmed').catch((lookupError) => {
      // The lookup error is the one to report (the RPC is down); keep the original in the log.
      console.error(e);
      throw lookupError;
    });
    if (!landed || landed.owner.equals(SystemProgram.programId)) throw e;
    await assertResumable(landed, meta, owner);
  }
}

// A title without details means writeFields never landed; finish it, but only for the same owner and bike.
async function assertResumable(info: AccountInfo<Buffer>, meta: TokenMetadata, owner: PublicKey) {
  if (!info.owner.equals(TOKEN_2022_PROGRAM_ID)) fail(409, BLOCKED);
  const c = connection();
  const [onchain, holder] = await Promise.all([metadataOf(c, meta.mint), getHolder(c, meta.mint, owner)]);
  if (!onchain || hasDetails(onchain) || onchain.name !== meta.name || !holder) {
    fail(409, 'This bike is already registered.');
  }
}

async function createTitle(meta: TokenMetadata, owner: PublicKey, hash: string, funded: number) {
  const r = registry().publicKey;
  const { mint, name } = meta;
  const seed = seedFor(hash);
  const ata = getAssociatedTokenAddressSync(mint, owner, false, TOKEN_2022_PROGRAM_ID);
  const tx = new Transaction();
  const topUp = (await rentFor(meta)) - funded;
  if (topUp > 0) tx.add(SystemProgram.transfer({ fromPubkey: r, toPubkey: mint, lamports: topUp }));
  // Transfer + allocate + assign instead of createAccountWithSeed, which fails if someone pre-funded the address.
  // Only the registry, as seed base, can sign allocate and assign, so a squatter can't take the address.
  tx.add(
    SystemProgram.allocate({
      accountPubkey: mint,
      basePubkey: r,
      seed,
      space: MINT_LEN,
      programId: TOKEN_2022_PROGRAM_ID,
    }),
    SystemProgram.assign({ accountPubkey: mint, basePubkey: r, seed, programId: TOKEN_2022_PROGRAM_ID }),
    createInitializeMetadataPointerInstruction(mint, r, mint, TOKEN_2022_PROGRAM_ID),
    createInitializeMintInstruction(mint, 0, r, r, TOKEN_2022_PROGRAM_ID),
    createInitializeInstruction({
      programId: TOKEN_2022_PROGRAM_ID,
      metadata: mint,
      updateAuthority: r,
      mint,
      mintAuthority: r,
      name,
      symbol: SYMBOL,
      uri: '',
    }),
    // In the first transaction, so the title counts as genuine even if the details transaction never lands.
    createUpdateFieldInstruction({
      programId: TOKEN_2022_PROGRAM_ID,
      metadata: mint,
      updateAuthority: r,
      field: 'frameHash',
      value: hash,
    }),
    createAssociatedTokenAccountIdempotentInstruction(r, ata, owner, mint, TOKEN_2022_PROGRAM_ID),
    createMintToInstruction(mint, ata, r, 1, [], TOKEN_2022_PROGRAM_ID),
    createSetAuthorityInstruction(mint, r, AuthorityType.MintTokens, null, [], TOKEN_2022_PROGRAM_ID),
    memo(`${MEMO.register}${hash}`),
  );
  await sendAndConfirmTransaction(connection(), tx, [registry()], { commitment: 'confirmed' });
}

// The other fields go in a second transaction: all of it in one would exceed the 1232-byte limit.
async function writeFields(meta: TokenMetadata) {
  const c = connection();
  const r = registry().publicKey;
  for (let attempt = 1; ; attempt++) {
    try {
      const tx = new Transaction();
      const topUp = (await rentFor(meta)) - (await c.getBalance(meta.mint, 'confirmed'));
      if (topUp > 0) tx.add(SystemProgram.transfer({ fromPubkey: r, toPubkey: meta.mint, lamports: topUp }));
      for (const [field, value] of meta.additionalMetadata) {
        if (field === 'frameHash') continue;
        tx.add(
          createUpdateFieldInstruction({
            programId: TOKEN_2022_PROGRAM_ID,
            metadata: meta.mint,
            updateAuthority: r,
            field,
            value,
          }),
        );
      }
      tx.add(memo(MEMO.registerMeta));
      await sendAndConfirmTransaction(c, tx, [registry()], { commitment: 'confirmed' });
      return;
    } catch (e) {
      console.error(e);
      if (attempt >= 3)
        fail(502, 'The title was created but its details could not be saved. Submit the form again to finish.');
      await sleep(1500);
      // The previous attempt may have landed even though confirming it failed.
      if (hasDetails(await metadataOf(c, meta.mint).catch(() => null))) return;
    }
  }
}

async function loadTitleState(mintStr: unknown, owner: PublicKey, notOwner: string) {
  const mint = parseKey(mintStr, 'bike');
  const c = connection();
  if (!(await isGenuineTitle(mint, await metadataOf(c, mint), registry().publicKey)))
    fail(404, 'This bike is not registered.');
  const holder = await getHolder(c, mint, owner);
  if (!holder) fail(403, notOwner);
  return { mint, ...holder };
}

async function presign(ixs: TransactionInstruction[], mint: PublicKey) {
  const { blockhash, lastValidBlockHeight } = await connection().getLatestBlockhash('confirmed');
  const tx = new Transaction({ feePayer: registry().publicKey, blockhash, lastValidBlockHeight }).add(...ixs);
  const ticket: Ticket = {
    mint: mint.toBase58(),
    blockhash,
    lastValidBlockHeight,
    expires: Date.now() + TICKET_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(ticket)).toString('base64url');
  // Phantom mobile refuses to sign while the fee payer signature is missing. Safe: any change to the message voids it.
  // So submit is only a relay: every authorization check belongs in the build* functions, before this signature.
  tx.partialSign(registry());
  return {
    tx: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64'),
    ticket: `${payload}.${ticketMac(tx, payload)}`,
  };
}

// A stateless MAC instead of a server-side list, so any serverless instance can check it.
// No single-use needed: the registry's signature is deterministic, so a replay is the same transaction and Solana drops it.
export const ticketMac = (tx: Transaction, payload: string) =>
  createHmac('sha256', digest(Buffer.concat([Buffer.from('bikecheck:ticket:'), registry().secretKey])))
    .update(digest(tx.serializeMessage()))
    .update(payload)
    .digest('base64url');

export function readTicket(tx: Transaction, ticket: unknown): Ticket | null {
  const [payload, mac] = String(ticket ?? '').split('.');
  if (!payload || !mac) return null;
  const expected = Buffer.from(ticketMac(tx, payload));
  const given = Buffer.from(mac);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const t = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Ticket;
  return t.expires > Date.now() ? t : null;
}

export async function buildTransfer(body: Record<string, unknown>) {
  const from = parseKey(body.from, 'sender');
  const to = parseKey(body.to, 'recipient');
  if (from.equals(to)) fail(400, 'You already own this title. Enter the buyer’s wallet address.');
  if (!PublicKey.isOnCurve(to.toBytes())) fail(400, 'The recipient must be a normal wallet address.');
  const title = await loadTitleState(body.mint, from, 'Only the current owner can transfer this title.');
  if (title.frozen) fail(409, 'This bike is reported stolen and can’t be transferred.');
  const r = registry().publicKey;
  const ata = getAssociatedTokenAddressSync(title.mint, to, false, TOKEN_2022_PROGRAM_ID);
  return presign(
    [
      createAssociatedTokenAccountIdempotentInstruction(r, ata, to, title.mint, TOKEN_2022_PROGRAM_ID),
      createTransferCheckedInstruction(title.tokenAccount, title.mint, ata, from, 1, 0, [], TOKEN_2022_PROGRAM_ID),
      // Return the emptied account's rent to the registry, or each transfer leaks the rent of the account it created.
      createCloseAccountInstruction(title.tokenAccount, r, from, [], TOKEN_2022_PROGRAM_ID),
      memo(MEMO.transfer),
    ],
    title.mint,
  );
}

export async function buildStolen(body: Record<string, unknown>) {
  const owner = parseKey(body.owner, 'owner');
  const stolen = body.stolen === true;
  const title = await loadTitleState(body.mint, owner, 'Only the current owner can report this bike.');
  if (stolen && title.frozen) fail(409, 'This bike is already reported stolen.');
  if (!stolen && !title.frozen) fail(409, 'This bike is not reported stolen.');
  const r = registry().publicKey;
  const ix = stolen ? createFreezeAccountInstruction : createThawAccountInstruction;
  return presign(
    [
      memo(stolen ? MEMO.stolen : MEMO.recovered, owner),
      ix(title.tokenAccount, title.mint, r, [], TOKEN_2022_PROGRAM_ID),
    ],
    title.mint,
  );
}

// Relays a message the registry built and pre-signed (proven by the ticket) once the wallet has signed it too.
export async function submit(body: Record<string, unknown>) {
  let tx: Transaction;
  try {
    tx = Transaction.from(Buffer.from(String(body.tx ?? ''), 'base64'));
  } catch {
    fail(400, 'Invalid transaction.');
  }
  const p = readTicket(tx, body.ticket);
  if (!p) fail(400, 'This request expired or was changed by the wallet. Please try again.');

  tx.partialSign(registry());
  let raw: Buffer;
  try {
    // serialize() verifies every signature, so this is the owner-signature check.
    raw = tx.serialize();
  } catch {
    fail(400, 'The wallet signature is missing or invalid.');
  }
  const c = connection();
  let signature: string;
  try {
    signature = await c.sendRawTransaction(raw, { preflightCommitment: 'confirmed' });
  } catch (e) {
    console.error(e);
    if (!(e instanceof SendTransactionError)) fail(503, 'Could not reach Solana. Please try again.');
    if (e.message.includes('Blockhash not found')) fail(400, 'This request expired. Please try again.');
    fail(400, 'Solana rejected this transaction. Reload the page and try again.');
  }

  const outcome = await confirmOutcome(signature, p).finally(() => invalidate(p.mint));
  if (outcome === 'failed') fail(400, 'The transaction failed on Solana.');
  return outcome === 'pending' ? { signature, pending: true as const } : { signature };
}

async function confirmOutcome(signature: string, p: Ticket) {
  const c = connection();
  try {
    const { value } = await c.confirmTransaction(
      {
        signature,
        blockhash: p.blockhash,
        lastValidBlockHeight: p.lastValidBlockHeight,
        // Give up before the browser's 30 s timeout and the function limit, so the "pending" answer can still be sent.
        abortSignal: AbortSignal.timeout(CONFIRM_WAIT_MS),
      },
      'confirmed',
    );
    return value.err ? 'failed' : 'ok';
  } catch (e) {
    console.error(e);
    const status = (await c.getSignatureStatus(signature, { searchTransactionHistory: true }).catch(() => null))?.value;
    if (status?.err) return 'failed';
    return status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized' ? 'ok' : 'pending';
  }
}

export function proofValid(mint: string, owner: string, sig: string, t: string) {
  const age = Date.now() / 1000 - Number(t);
  // -60: tolerate a phone clock that runs up to a minute fast.
  if (!(age >= -60 && age < PROOF_TTL_S)) return false;
  try {
    const key = createPublicKey({
      key: { kty: 'OKP', crv: 'Ed25519', x: new PublicKey(owner).toBuffer().toString('base64url') },
      format: 'jwk',
    });
    return verify(null, Buffer.from(proofMessage(mint, t)), key, Buffer.from(sig, 'base64url'));
  } catch {
    return false;
  }
}
