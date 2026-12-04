import { PublicKey } from '@solana/web3.js';

// Inlined into the browser bundle, so it must be keyless or domain-restricted. The server uses RPC_URL.
// The one place that names the Solana cluster: default RPC, Explorer links and the embedded wallet all follow it.
export const CLUSTER = 'devnet';
export const PUBLIC_RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || `https://api.${CLUSTER}.solana.com`;
export const SHOP_NAME = process.env.NEXT_PUBLIC_SHOP_NAME || 'BikeCheck Demo Shop';
export const REGISTRY_KEY = (() => {
  try {
    return new PublicKey(process.env.NEXT_PUBLIC_REGISTRY ?? '');
  } catch {
    return null;
  }
})();
export const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
export const SYMBOL = 'BIKECHECK';

// Memo text that labels a title's history events. Written by lib/server.ts, read back by classify() in lib/bike.ts.
export const MEMO = {
  register: 'bikecheck:register:',
  registerMeta: 'bikecheck:register-meta',
  transfer: 'bikecheck:transfer',
  stolen: 'bikecheck:stolen',
  recovered: 'bikecheck:recovered',
  // Not written yet: reserved for metadata edits by the registry (PRD §7.5).
  edit: 'bikecheck:edit:',
} as const;

// Seller proof: the owner signs this message, and the bike page accepts it for PROOF_TTL_S seconds.
export const PROOF_TTL_S = 300;
export const proofMessage = (mint: string, t: number | string) => `bikecheck:proof:${mint}:${t}`;

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=${CLUSTER}`;
export const explorerAddress = (a: string) => `https://explorer.solana.com/address/${a}?cluster=${CLUSTER}`;
export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
