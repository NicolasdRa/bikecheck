import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { PUBLIC_RPC_URL } from '../lib/config';

const KEYFILE = 'registry.json';
const ENVFILE = '.env.local';

function writePrivate(path: string, content: string) {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, content, { mode: 0o600 });
  renameSync(tmp, path);
  chmodSync(path, 0o600);
}
function keypairFrom(json: string, where: string) {
  try {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(json)));
  } catch {
    // Fixed message: JSON.parse errors quote the input, which is the secret key.
    console.error(`${where} does not hold a valid secret key.`);
    process.exit(1);
  }
}

// Keep values the user already set (RPC keys, shop name, admin key, extra variables) when re-running.
const old: Record<string, string> = {};
if (existsSync(ENVFILE)) {
  for (const line of readFileSync(ENVFILE, 'utf8').split('\n')) {
    const i = line.indexOf('=');
    if (i > 0) old[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
}

const fromFile = existsSync(KEYFILE) ? keypairFrom(readFileSync(KEYFILE, 'utf8'), KEYFILE) : null;
const fromEnv = old.REGISTRY_SECRET_KEY
  ? keypairFrom(old.REGISTRY_SECRET_KEY, `REGISTRY_SECRET_KEY in ${ENVFILE}`)
  : null;
if (fromFile && fromEnv && !fromFile.publicKey.equals(fromEnv.publicKey)) {
  console.error(
    `${KEYFILE} and REGISTRY_SECRET_KEY in ${ENVFILE} are different keys. Remove the wrong one and run again.`,
  );
  process.exit(1);
}
const registry = fromFile ?? fromEnv ?? Keypair.generate();
if (!fromFile) writePrivate(KEYFILE, JSON.stringify(Array.from(registry.secretKey)));

const env = {
  // Keep keys this script does not manage, such as NEXT_PUBLIC_PRIVY_APP_ID.
  ...old,
  // Empty means the default in lib/config.ts.
  NEXT_PUBLIC_RPC_URL: old.NEXT_PUBLIC_RPC_URL ?? '',
  RPC_URL: old.RPC_URL ?? '',
  NEXT_PUBLIC_REGISTRY: registry.publicKey.toBase58(),
  NEXT_PUBLIC_SHOP_NAME: old.NEXT_PUBLIC_SHOP_NAME ?? '',
  REGISTRY_SECRET_KEY: JSON.stringify(Array.from(registry.secretKey)),
  ADMIN_KEY: old.ADMIN_KEY || randomBytes(18).toString('base64url'),
};
writePrivate(
  ENVFILE,
  `${Object.entries(env)
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')}\n`,
);

console.log(`Registry public key: ${env.NEXT_PUBLIC_REGISTRY}`);
console.log(`Wrote ${ENVFILE} (admin key is stored there). ${KEYFILE} is the key backup: copy both to the server.`);

const connection = new Connection(env.RPC_URL || env.NEXT_PUBLIC_RPC_URL || PUBLIC_RPC_URL, 'confirmed');
try {
  const balance = await connection.getBalance(registry.publicKey);
  console.log(`Balance: ${balance / LAMPORTS_PER_SOL} SOL`);
  if (balance < 0.5 * LAMPORTS_PER_SOL) {
    const sig = await connection.requestAirdrop(registry.publicKey, LAMPORTS_PER_SOL);
    await connection.confirmTransaction(sig, 'confirmed');
    console.log(`Airdrop OK. Balance: ${(await connection.getBalance(registry.publicKey)) / LAMPORTS_PER_SOL} SOL`);
  }
} catch {
  console.log(
    `Balance check or airdrop failed (RPC unreachable, or the devnet faucet is closed or rate-limited). Fund ${env.NEXT_PUBLIC_REGISTRY} at https://faucet.solana.com`,
  );
}
console.log('Admin page: http://localhost:3000/shop');
