// Chain reads shared by browser and server: listBikes runs in the browser (/my), getBike and its transaction cache
// run on the server. Keep this module free of secrets and Node-only imports.
import {
  getAccount,
  getAssociatedTokenAddressSync,
  getTokenMetadata,
  TOKEN_2022_PROGRAM_ID,
  TokenError,
} from '@solana/spl-token';
import type { TokenMetadata } from '@solana/spl-token-metadata';
import { type Connection, type ParsedTransactionWithMeta, PublicKey, type TokenBalance } from '@solana/web3.js';
import { MEMO, MEMO_PROGRAM_ID, SYMBOL, short, sleep } from './config';
import { seedFor } from './frame';

export type HistoryEvent = { sig: string; time: number | null; kind: string; label: string };

export type Bike =
  | { exists: false }
  | {
      exists: true;
      status: 'registered' | 'stolen' | 'no-holder';
      make: string;
      model: string;
      color: string;
      verifiedBy: string;
      registeredAt: string;
      owner: string | null;
      ownersCount: number;
      history: HistoryEvent[];
      stale?: true;
    };

// TokenError means "not a readable mint" (missing, wrong owner or layout). RPC failures must propagate instead.
export const metadataOf = (connection: Connection, mint: PublicKey) =>
  getTokenMetadata(connection, mint, 'confirmed').catch((e) => {
    if (e instanceof TokenError) return null;
    throw e;
  });

export const metaField = (meta: TokenMetadata | null, key: string) =>
  meta?.additionalMetadata.find(([k]) => k === key)?.[1];

// verifiedBy is the last field the registration writes, so its presence means the details landed.
export const hasDetails = (meta: TokenMetadata | null) => metaField(meta, 'verifiedBy') !== undefined;

async function holderAt(connection: Connection, tokenAccount: PublicKey) {
  try {
    const acc = await getAccount(connection, tokenAccount, 'confirmed', TOKEN_2022_PROGRAM_ID);
    return acc.amount === 1n ? { tokenAccount, owner: acc.owner, frozen: acc.isFrozen } : null;
  } catch (e) {
    if (e instanceof TokenError) return null;
    throw e;
  }
}

// Not getTokenLargestAccounts: public RPCs rate-limit it hard. Our transfers always land in the owner's ATA.
export const getHolder = (connection: Connection, mint: PublicKey, owner: PublicKey) =>
  holderAt(connection, getAssociatedTokenAddressSync(mint, owner, true, TOKEN_2022_PROGRAM_ID));

function memoOf(tx: ParsedTransactionWithMeta): string | null {
  for (const ix of tx.transaction.message.instructions) {
    if (ix.programId.equals(MEMO_PROGRAM_ID) && 'parsed' in ix && typeof ix.parsed === 'string') return ix.parsed;
  }
  return null;
}

function holderAfter(tx: ParsedTransactionWithMeta, mint: string) {
  const b = tx.meta?.postTokenBalances?.find((b) => b.mint === mint && b.uiTokenAmount.amount === '1');
  return b?.owner ? { owner: b.owner, account: tx.transaction.message.accountKeys[b.accountIndex].pubkey } : null;
}

// Anyone can touch a mint for free (e.g. create an empty token account for it); only real changes belong in history.
function changesTitle(tx: ParsedTransactionWithMeta, mint: string) {
  const amounts = (list?: TokenBalance[] | null) =>
    new Map((list ?? []).filter((b) => b.mint === mint).map((b) => [b.accountIndex, b.uiTokenAmount.amount]));
  const pre = amounts(tx.meta?.preTokenBalances);
  const post = amounts(tx.meta?.postTokenBalances);
  const balanceChanged = [...new Set([...pre.keys(), ...post.keys()])].some(
    (i) => (pre.get(i) ?? '0') !== (post.get(i) ?? '0'),
  );
  return balanceChanged || tx.transaction.message.accountKeys.some((k) => k.writable && k.pubkey.toBase58() === mint);
}

export function classify(memo: string | null, fromRegistry: boolean, newOwner: string | null) {
  // Memos are free text anyone can attach, so only trust ones in transactions the registry paid for.
  const m = (fromRegistry && memo) || '';
  if (m.startsWith(MEMO.register))
    return { kind: 'register', label: `Registered to ${newOwner ? short(newOwner) : '?'}` };
  if (m === MEMO.registerMeta) return { kind: 'register-meta', label: 'Registration details written' };
  if (m === MEMO.transfer) return { kind: 'transfer', label: `Transferred to ${newOwner ? short(newOwner) : '?'}` };
  if (m === MEMO.stolen) return { kind: 'stolen', label: 'Reported stolen by owner' };
  if (m === MEMO.recovered) return { kind: 'recovered', label: 'Reported recovered by owner' };
  if (m.startsWith(MEMO.edit))
    return { kind: 'edit', label: `Details changed: ${m.slice(MEMO.edit.length)} (by registry)` };
  return { kind: 'unrecognized', label: 'Unrecognized change' };
}

// Anyone can create a mint that copies our metadata, but only the registry can create an account at
// createWithSeed(registry, frameHash), so this check is what makes a title shop-verified.
export async function isGenuineTitle(mint: PublicKey, meta: TokenMetadata | null, registry: PublicKey) {
  const hash = metaField(meta, 'frameHash');
  return !!hash && (await PublicKey.createWithSeed(registry, seedFor(hash), TOKEN_2022_PROGRAM_ID)).equals(mint);
}

// Confirmed transactions never change, so each is fetched once; public RPCs rate-limit getTransaction hard.
// ponytail: unbounded, fine for a demo; add an LRU cap if the process serves many bikes.
const txCache = new Map<string, ParsedTransactionWithMeta>();

async function parsedTransactions(connection: Connection, signatures: string[]) {
  const opts = { commitment: 'confirmed', maxSupportedTransactionVersion: 0 } as const;
  const missing = signatures.filter((s) => !txCache.has(s));
  // Small sequential batches: providers cap batch size and rate-limit large bursts differently.
  for (let i = 0; i < missing.length; i += 10) {
    const batch = missing.slice(i, i + 10);
    let got = await connection.getParsedTransactions(batch, opts);
    // A lagging RPC node can return null for a just-confirmed transaction; retry once, then skip it.
    if (got.includes(null)) {
      await sleep(500);
      got = got.concat(await connection.getParsedTransactions(batch, opts));
    }
    // Key by the transaction's own signature: JSON-RPC batch replies may come back in any order.
    for (const tx of got) if (tx) txCache.set(tx.transaction.signatures[0], tx);
  }
  return signatures.map((s) => txCache.get(s) ?? null);
}

// The most signatures one getSignaturesForAddress call returns.
const SIG_PAGE = 1000;

export async function getBike(connection: Connection, mint: PublicKey, registry: PublicKey): Promise<Bike> {
  const info = await connection.getAccountInfo(mint, 'confirmed');
  if (!info?.owner.equals(TOKEN_2022_PROGRAM_ID)) return { exists: false };
  const meta = await metadataOf(connection, mint);
  if (!(await isGenuineTitle(mint, meta, registry))) return { exists: false };

  // ponytail: one page of signatures; paginate with `before` if a bike ever gets that busy.
  const sigs = await connection.getSignaturesForAddress(mint, { limit: SIG_PAGE }, 'confirmed');
  // Sort by slot ourselves: load-balanced RPCs can return recent, not-yet-finalized signatures out of order.
  const ok = sigs.filter((s) => !s.err).sort((a, b) => a.slot - b.slot);
  const txs = await parsedTransactions(
    connection,
    ok.map((s) => s.signature),
  );

  const mintStr = mint.toBase58();
  const history: HistoryEvent[] = [];
  let lastOwner: string | null = null;
  let lastAccount: PublicKey | null = null;
  let ownersCount = 0;
  for (const tx of txs) {
    if (!tx) continue;
    // Owner count comes from actual token balances, so a transfer without our memo still counts.
    const after = holderAfter(tx, mintStr);
    if (after) lastAccount = after.account;
    if (after && after.owner !== lastOwner) {
      ownersCount++;
      lastOwner = after.owner;
    }
    const fromRegistry = tx.transaction.message.accountKeys[0].pubkey.equals(registry);
    if (!fromRegistry && !changesTitle(tx, mintStr)) continue;
    history.push({
      sig: tx.transaction.signatures[0],
      time: tx.blockTime ?? null,
      ...classify(memoOf(tx), fromRegistry, after?.owner ?? null),
    });
  }
  // The last account that received the title is the only candidate; a burn or close leaves no holder.
  let holder = lastAccount ? await holderAt(connection, lastAccount) : null;
  // A full page can hide the latest transfer behind spam; only then pay for the rate-limited frameTitle.
  if (!holder && sigs.length >= SIG_PAGE) {
    const top = (await connection.getTokenLargestAccounts(mint, 'confirmed')).value.find((a) => a.amount === '1');
    if (top) holder = await holderAt(connection, top.address);
  }

  const field = (k: string) => metaField(meta, k) ?? '';
  return {
    exists: true,
    status: !holder ? 'no-holder' : holder.frozen ? 'stolen' : 'registered',
    make: field('make'),
    model: field('model'),
    color: field('color'),
    verifiedBy: field('verifiedBy'),
    registeredAt: field('registeredAt'),
    owner: holder?.owner.toBase58() ?? null,
    ownersCount,
    history,
  };
}

export type OwnedBike = { mint: string; owner: string; name: string; stolen: boolean };

export async function listBikes(connection: Connection, owner: PublicKey, registry: PublicKey): Promise<OwnedBike[]> {
  const { value } = await connection.getParsedTokenAccountsByOwner(
    owner,
    { programId: TOKEN_2022_PROGRAM_ID },
    'confirmed',
  );
  const held = value
    .map((v) => v.account.data.parsed.info)
    .filter((i) => i.tokenAmount.amount === '1' && i.tokenAmount.decimals === 0);
  const bikes = await Promise.all(
    held.map(async (i) => {
      const mint = new PublicKey(i.mint);
      const meta = await metadataOf(connection, mint);
      // Symbol and update authority are a cheap prefilter; isGenuineTitle() is the real check.
      if (
        meta?.symbol !== SYMBOL ||
        !meta.updateAuthority?.equals(registry) ||
        !(await isGenuineTitle(mint, meta, registry))
      )
        return null;
      return {
        mint: i.mint as string,
        owner: owner.toBase58(),
        name: meta.name.replace(/^BikeCheck /, ''),
        stolen: i.state === 'frozen',
      };
    }),
  );
  return bikes.filter((b): b is OwnedBike => b !== null);
}
