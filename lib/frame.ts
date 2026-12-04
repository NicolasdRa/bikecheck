import { TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';

export const seedFor = (hash: string) => hash.slice(0, 32);

const FRAME_MIN = 4;
const FRAME_MAX = 40;
export const FRAME_RULE = `Enter a valid frame number (${FRAME_MIN} to ${FRAME_MAX} letters or digits).`;
export const isValidFrame = (normalized: string) => normalized.length >= FRAME_MIN && normalized.length <= FRAME_MAX;

// Normalizes a frame number and derives its hash and title address. It does not validate: see isValidFrame.
// Web Crypto exists in browsers (secure contexts) and Node, so client and server hash identically.
export async function frameTitle(frame: string, registry: PublicKey) {
  const normalized = frame.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`bikecheck:v1:${normalized}`));
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  const mint = await PublicKey.createWithSeed(registry, seedFor(hash), TOKEN_2022_PROGRAM_ID);
  return { normalized, hash, mint };
}
