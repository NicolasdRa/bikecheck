import { TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';

export const seedFor = (hash: string) => hash.slice(0, 32);

// Web Crypto exists in browsers (secure contexts) and Node, so client and server hash identically.
export async function lookup(frame: string, registry: PublicKey) {
  const normalized = frame.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`bikecheck:v1:${normalized}`));
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  const mint = await PublicKey.createWithSeed(registry, seedFor(hash), TOKEN_2022_PROGRAM_ID);
  return { normalized, hash, mint };
}
