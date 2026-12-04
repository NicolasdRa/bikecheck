# BikeCheck

A digital ownership title for every bicycle, on Solana devnet. **Check a used bike before you pay for it. No title in the seller's wallet, no deal.**

## Problem

- Berlin recorded **20,459 bicycle thefts in 2025**, and only **4.9%** were solved ([Berlin Senate answer S19-25617, April 2026](https://pardok.parlament-berlin.de/starweb/adis/citat/VT/19/SchrAnfr/S19-25617.pdf)).
- The Berlin police offer free voluntary bike registration, but only **6,950 bikes** were registered in 2025 (same source).
- Under §935 BGB, the original owner can reclaim a stolen bike even from a buyer acting in good faith. Today the buyer can only ask a police station or get a handwritten sales contract ([source](https://www.deutsche-handwerks-zeitung.de/?p=160251)).
- Police registration records the owner at the moment of registration. Private resales between strangers, where stolen bikes are sold, leave no shared, checkable record.

## Solution

- **Shops** register a bike when they sell it; a one-of-one title token goes to the owner's wallet.
- **Anyone** types a frame number (or scans the QR sticker) and sees: registered or not, number of owners, stolen or not, full history. No wallet, no account.
- **Owners** transfer the title when they sell, and report it stolen (the title freezes) or recovered.

Buyer rule: "Registered" alone is not "safe". A registered bike is only safe to buy if the seller transfers the title to you.

## Why Solana

1. **Public, checkable title history.** Every ownership change is public and permanent; anyone can check it for free. The MVP still has one operator (the registry).
2. **Rules enforced by the token program.** A frozen (stolen) title cannot be transferred. Token-2022 enforces this onchain, not our server.
3. **The operator cannot take your title.** Only the owner's signature moves a title. The registry can freeze it, never transfer it. Wallet-controlled assets, not platform-controlled accounts.
4. **Gasless.** The registry pays every fee (fractions of a cent); owners and buyers never need SOL.

## Setup (devnet)

```bash
npm ci
npm run setup      # creates (or reuses) registry.json + .env.local, tries a devnet airdrop
npm run dev        # http://localhost:3000, admin page at /shop
```

The devnet RPC faucet is currently closed (`requestAirdrop` returns 410), so fund the printed registry address at https://faucet.solana.com (a few SOL covers hundreds of registrations). The admin key is in `.env.local` (`ADMIN_KEY`); enter it in the password field on `/shop`.

RPC: put a free Helius or QuickNode devnet URL into `RPC_URL` in `.env.local` for the demo; the public RPC rate-limits hard. `RPC_URL` is server-only. `NEXT_PUBLIC_RPC_URL` is inlined into the browser bundle (`/my` reads owned titles from it), so it must stay keyless or be a domain-restricted key; the default is the public devnet RPC.

Keys: `registry.json` is the backup of the registry key; `.env.local` holds the same key plus the admin key. Re-running setup reuses `registry.json`, recreates it from `.env.local` if only that exists, and stops if the two disagree; it only generates a new key when neither exists. Both files are git-ignored and written with mode 600.

Tests:

```bash
npm test           # frame normalization: 'wbk 1234-ab', 'WBK1234AB', 'wbk-1234-AB' -> same hash and mint
npm run e2e        # needs a funded registry: register, duplicate, transfer, stolen, refused, recovered, unknown, transfer loop
```

`npm run e2e` uses two fresh keypairs with 0 SOL and calls the same functions as the API routes, so passing also proves the flows are gasless. It also checks that a transfer closes the sender's token account and that a transfer loop costs the registry only fees. Run it against the exact RPC URL you will demo with: support for batched `getParsedTransactions` varies by provider.

### Phones

Phones must open the app inside the **Phantom in-app browser** (paste the HTTPS URL in Phantom's browser tab), and Phantom must be in **testnet mode** (Settings → Developer settings → Testnet mode → Solana Devnet). Phones cannot open `localhost`, and the frame lookup uses Web Crypto, which needs HTTPS (or localhost), so use the deployed URL.

## Demo script (about 3 min)

1. **Problem (30 s):** "My bike was stolen twice in Berlin." Berlin numbers above. "Would you know if the bike you're buying on Kleinanzeigen is stolen?"
2. **Shop registers a bike** on `/shop` (tap "Use my connected wallet" or paste the owner's address). The title lands in the owner's phone wallet; print the QR as a frame sticker.
3. **Buyer checks the frame number** on `/`: green, "Registered · Shop-verified", 1 owner.
4. **Sale:** on `/my` the owner taps Transfer and pastes the buyer's address. Owner count goes to 2. Optional: "Show proof" makes a QR the buyer scans; the bike page then shows "Seller owns this title".
5. **Theft:** the new owner taps "Report stolen". The page turns red and a resale attempt is refused.
6. **Why Solana, limits and next steps (30 s):** see below.

Prepare 2–3 test wallets in advance (they need no SOL). Pre-register two demo bikes, one green and one reported stolen, and put the live URL plus both QR codes on the last slide so judges can scan them without a wallet.

## Architecture

```mermaid
flowchart LR
  Buyer[Buyer browser] -- frame number hashed locally --> Bike["/bike/[mint]"]
  Owner["Owner + Phantom or email login (Privy)"] --> My["/my"]
  Shop[Shop + admin key] --> ShopPage["/shop"]
  Bike --> API["Next.js API (one Node process)"]
  My -- "1 build tx" --> API
  My -- "2 wallet signs, 3 submit" --> API
  ShopPage -- "x-admin-key" --> API
  API -- "registry pays fees, co-signs" --> Solana[(Solana devnet: Token-2022 + Memo)]
  My -- read owned titles --> Solana
```

- **Title = one Token-2022 mint per bike** at `createWithSeed(registry, frameHash[0..32], Token-2022)`. Anyone can compute the address from a frame number, so no database is needed, and the same frame cannot be registered twice. `frameHash = sha256("bikecheck:v1:" + normalized)`; the raw frame number never goes onchain (`lib/frame.ts`).
- **Mint:** decimals 0, supply 1, mint authority removed after minting, freeze authority = registry, MetadataPointer + TokenMetadata (make, model, color, frameHash, registeredAt, verifiedBy).
- **State is read from the chain** (`lib/bike.ts`): holder = the last token account that received the title (from history), checked with `getAccount` (not `getTokenLargestAccounts`, which public RPCs rate-limit hard), stolen = token account frozen, no holder (e.g. burned) = grey "do not buy", history from `getSignaturesForAddress` (fetched in batches of 10, each confirmed transaction cached in memory after its first fetch) classified by memo (`bikecheck:register|register-meta|transfer|stolen|recovered|edit:<field>`). A transaction not paid by the registry shows as "Unrecognized change" only if it changed a token balance of the title or wrote to the mint, so free spam (an empty token account for the mint) stays out of the history. `/api/bike` and the bike page share a 3 s in-memory cache (per server instance) that dedupes concurrent reads, serves the last good result if the RPC fails, and is dropped after every submitted transaction.
- **Server** (`lib/server.ts`, `server-only`): registry keypair, registration, transaction building, submit, in-memory rate limit per IP and minute (30 for registration and tx building together, 120 each for submit and bike reads).

| File | Purpose |
|---|---|
| `scripts/setup.ts` | registry keypair, `.env.local`, airdrop attempt |
| `scripts/e2e.ts` | devnet end-to-end check (PRD §11 steps 2–7) |
| `lib/config.ts` | public env, constants, Explorer links |
| `lib/frame.ts` (+ `.test.ts`) | normalize, hash, mint address (browser and server) |
| `lib/bike.ts` | read status, owner, history, owned bikes from chain |
| `lib/server.ts` | registry, register, build/submit gasless tx, rate limit, admin check, seller proof |
| `app/api/register`, `app/api/bike`, `app/api/tx/[action]` | `POST /api/register`, `GET /api/bike?mint=`, `POST /api/tx/{transfer,stolen,submit}` |
| `app/(public)`: `page.tsx`, `bike/[mint]` | search and bike page; no wallet or login code is loaded here |
| `app/(wallet)`: `shop`, `my` | shop form and my bikes, wrapped in the wallet providers |
| `components/Providers.tsx`, `components/Shell.tsx`, `components/QR.tsx` | wallet providers + button, page header, QR code |

## Decisions and deviations from the PRD

- **Gasless signing order (deviates from PRD §7.6).** `POST /api/tx/{transfer|stolen}` validates, builds the transaction (fee payer = registry, fresh blockhash) and signs it with the registry key before returning it: Phantom mobile refuses to sign while the fee payer signature is missing. So the build step is the only authorization gate. Every check must happen there, and any change to the message voids the registry signature. The response also carries a ticket: an HMAC over the message hash, the mint and a 60-second expiry (about a blockhash lifetime), keyed from the registry secret. The wallet signs, and the browser posts transaction + ticket to `/api/tx/submit` instead of sending it to the RPC itself, so the server can confirm it and drop its cached read. Submit is a relay: it refuses the transaction unless the ticket matches this exact message and the owner's signature is valid, then signs again (the same signature, in case the wallet dropped it) and sends. The ticket is stateless, so it works on serverless hosting. It is not single-use, and doesn't need to be: the registry's signature is deterministic, so a replay is the identical transaction and Solana drops it as already processed. The registry only ever signs messages it built itself. If confirmation times out after sending, the server checks the signature status and answers 202 "pending" when it is still unknown; `/my` then shows the Explorer link. The rate limit and the read cache live in memory per server instance, so on Vercel they are best-effort; that is acceptable for a devnet demo.
- **Transfers close the sender's token account** in the same transaction and return its rent to the registry, so repeated transfers don't drain the registry (each one creates the recipient's account).
- **Registration is always two transactions.** The first (create, metadata pointer, mint, metadata, `frameHash`, ATA, mint 1, remove mint authority, memo) already makes the title genuine and visible; adding the other five metadata fields would get close to the 1232-byte limit depending on input lengths. The second writes those fields, carries `bikecheck:register-meta` and is retried up to 3 times (it stops early if the fields already landed). Submitting the same frame again finishes a half-registered bike instead of refusing it, but only for the same owner and make/model.
- **Genuineness check.** Anyone can create a mint that copies our name and symbol, so a title only counts (bike page, `/my`, all actions) if its address equals `createWithSeed(registry, frameHash)`. Only the registry can create an account at that address.
- **Owner count from token balances**, not memos, so a title moved directly from a wallet still counts (it shows as "Unrecognized change"). Memos only label events in transactions paid by the registry; anyone can attach memo text.
- **Email login (optional).** With `NEXT_PUBLIC_PRIVY_APP_ID` set, `/my` also offers login by email or passkey. Privy creates an embedded Solana wallet in the background, and it signs the same registry-paid transactions as Phantom (tested: the message bytes stay unchanged). Privy's confirm screens are off, since every signature starts with a button on our page. Without the variable the app is Phantom-only, as before. `@privy-io/react-auth` is pinned to an exact version, and `@solana/kit`, `@solana-program/*` and `@stripe/stripe-js` are in `package.json` only as its peers: `.npmrc` sets `legacy-peer-deps`, so npm neither installs nor checks them. Recheck those peers when you update Privy.
- **Seller proof** signatures are base64url in the link and verified with Node's built-in Ed25519 (`tweetnacl` is not installed with web3.js 1.99, and `bs58` is not needed).
- **Bike page** is a server component that reads through the same cache as `/api/bike`; `/my` reads owned titles straight from the RPC in the browser.
- **Rate limit is 30 per minute, not the PRD's example 10:** at a venue everyone shares one NAT address.
- **Setup does not edit `.gitignore`** (PRD §8.1): the committed `.gitignore` already lists `registry.json` and `.env*`.

## Deploy to Vercel (free Hobby plan)

1. `npx vercel login`, then `npx vercel link` in the repo.
2. Add the variables from `.env.local` as Production env vars (`npx vercel env add <NAME> production`, paste the value): `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_REGISTRY`, `NEXT_PUBLIC_SHOP_NAME`, `REGISTRY_SECRET_KEY`, `ADMIN_KEY`, and optionally `RPC_URL` (keyed Helius devnet URL, server only) and `NEXT_PUBLIC_PRIVY_APP_ID` (email login).
3. `npx vercel --prod`. Open the printed `https://….vercel.app` URL in Phantom's in-app browser.

`NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.

## Deploy to a VPS (alternative)

One long-running Node process behind Caddy (HTTPS automatic). Example for Ubuntu with Node 20+ and Caddy installed; `<ip>` is the server's IPv4 address.

```bash
# as root
adduser --system --group --home /opt/bikecheck bikecheck
git clone <repo-url> /opt/bikecheck/app
chown -R bikecheck:bikecheck /opt/bikecheck
# on the laptop: copy the key backup and the env file
scp .env.local registry.json root@<ip>:/opt/bikecheck/app/
# back on the server
chown bikecheck:bikecheck /opt/bikecheck/app/.env.local /opt/bikecheck/app/registry.json
chmod 600 /opt/bikecheck/app/.env.local /opt/bikecheck/app/registry.json
# NEXT_PUBLIC_* values are inlined at build time, so .env.local must exist before building
sudo -u bikecheck sh -c 'cd /opt/bikecheck/app && npm ci && npm run build'
which npm   # use this path in ExecStart below
```

`/etc/systemd/system/bikecheck.service`:

```ini
[Unit]
Description=BikeCheck
Wants=network-online.target
After=network-online.target

[Service]
User=bikecheck
Group=bikecheck
WorkingDirectory=/opt/bikecheck/app
Environment=NODE_ENV=production
# Must be the real npm path from `which npm` (nvm or NodeSource installs differ)
ExecStart=/usr/bin/npm start -- -H 127.0.0.1 -p 3000
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
```

`/etc/caddy/Caddyfile` (`<ip>.sslip.io` resolves to `<ip>`, so no domain is needed):

```
<ip>.sslip.io {
    reverse_proxy 127.0.0.1:3000
}
```

```bash
systemctl daemon-reload && systemctl enable --now bikecheck
systemctl reload caddy
```

The app listens on 127.0.0.1 only, so Caddy is the sole entry point. Caddy discards client-supplied `X-Forwarded-For` by default and appends the real client address; the rate limit uses the right-most entry. If you expose port 3000 directly, the rate limit can be spoofed.

Updating: `next build` replaces `.next` under the running server, so stop the service first (a minute of downtime), or build and restart immediately:

```bash
systemctl stop bikecheck
sudo -u bikecheck sh -c 'cd /opt/bikecheck/app && git pull && npm ci && npm run build'
systemctl start bikecheck
```

Before the demo, run `sudo -u bikecheck sh -c 'cd /opt/bikecheck/app && npm run e2e'` once against the exact RPC URL you will demo with.

## Known limitations

- **First registration is the trust anchor.** That's why only the registry/shop can mint. Self-registration is deliberately out of scope.
- **Frame numbers can be filed off**, and short frame numbers can be guessed from their hash.
- **Freezing relies on the registry as freeze authority**, a trusted party. The registry also stays metadata update authority; edits must carry `bikecheck:edit:<field>`, and silent edits still show as "Unrecognized change".
- **It doesn't stop theft.** It reduces the resale value of stolen bikes.
- **Gap before the theft report.** A thief can sell before the owner reports. The buyer rule ("seller must transfer the title") closes this gap; the stolen flag alone does not.
- **Lost wallet = stuck title.** Real version: the shop re-issues the title after an ID check.
- **Cold start.** Almost no bike has a title today, so most checks show grey.
- **Pre-funded mint address.** Anyone can send SOL to the address a frame number maps to before the shop registers it. Registration still works: it creates the title with transfer + `allocateWithSeed` + `assignWithSeed`, which only the registry can sign, and keeps the squatter's SOL in the title's rent.
- **Titles moved outside the app into a non-standard token account.** The bike page still shows the right owner, but transfer and stolen reports look only at the owner's associated token account and refuse with "Only the current owner…". Wallets send to that account by default, so this is rare; the owner can move the title there and pay that one fee.
- **Seller proof is replayable for 5 minutes.** Whoever has the proof link can show it until it expires. Only the title transfer is real proof.
- **npm audit advisories** in the dependencies of `@solana/web3.js` v1 are accepted for this devnet demo.
- **Wallet addresses are public.** Anyone who scans the sticker sees the owner's wallet address and history. Under GDPR a wallet address can be personal data; a real version needs a privacy review.

**Prior art:** Collector Crypt tokenizes physical trading cards on Solana but locks the cards in a vault, so token and item cannot separate. A bike rides around; the frame number is the only link, and that is the weak point.

**Next steps:** Superteam Germany grant (up to 10K USDG) or the Colosseum hackathon, bike-shop and police coding-event partners, multi-issuer support (several shops), photo hashes, insurance integration, atomic sale with a stablecoin, mainnet.
