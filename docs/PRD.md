# BikeCheck: Product Requirements Document

**Status:** Ready for implementation · **Deadline:** demo-ready by tomorrow (HTW MVP Challenge, Superteam Germany Workshop 2)
**Builder:** solo, TypeScript only (no Rust / Anchor) · **Network:** Solana **devnet** only

> Instructions for the implementing agent: build exactly the scope marked **MUST**. Build **SHOULD** items only once every MUST item works end to end on devnet. Do not start **STRETCH** items before that. Where this document makes a technical decision, follow it. Where it doesn't, choose the simplest option and note it in the README.

---

## 1. Summary

BikeCheck (formerly "Bike Pass", renamed because bikepass.eu exists) gives every bicycle a digital ownership title on Solana, like the registration papers of a car. The title is linked to the bike's frame number.

- **Shops** register a bike when they sell it, and the title goes to the owner's wallet.
- **Anyone** can type in a frame number and see whether the bike is registered, how many owners it has had, and whether it has been reported stolen. No account is needed.
- **Owners** can transfer the title when they sell the bike, and report it stolen. A stolen bike's title is frozen and cannot be transferred.

One-line pitch: *"Check a used bike before you pay for it. No title in the seller's wallet, no deal."*

**Core buyer rule:** a registered bike is only safe to buy if the seller can move the title to the buyer. "Registered" alone is not "safe": a thief can sell a registered bike before the owner reports it.

## 2. Problem and context

The figures below go into the README and the pitch. Do not change them.

- **Thefts:** Berlin recorded **20,459 bicycle thefts in 2025**, and only **4.9%** were solved. Source: Berlin Senate answer S19-25617, April 2026: https://pardok.parlament-berlin.de/starweb/adis/citat/VT/19/SchrAnfr/S19-25617.pdf
- **Registration exists but is little used:** The Berlin police offer free voluntary bike registration, but only **6,950 bikes** were registered in 2025 (same source).
- **Buyers carry the risk:** Under §935 BGB, the original owner can reclaim a stolen bike even from a buyer acting in good faith. Today the buyer can only ask a police station or get a handwritten sales contract. Source: https://www.deutsche-handwerks-zeitung.de/?p=160251
- **What's missing:** Existing police registration records the owner at the moment of registration. Private resales between strangers, where stolen bikes are sold, leave no shared, checkable record.

## 3. Why Solana (judging criterion: "a specific benefit over a simpler alternative")

1. **Public, checkable title history.** Ownership changes between private parties are recorded publicly and permanently, and anyone (buyer, shop, insurer, marketplace) can check them for free without an account at our service. The MVP still has one operator (the registry); say so, and do not claim "no central operator".
2. **Rules enforced by the token program.** A frozen (stolen) title cannot be transferred. The SPL Token-2022 program enforces this onchain, not our server.
3. **The operator cannot take your title.** Only the owner's signature can move a title. The registry can freeze it, but it can never transfer it to someone else. A normal database operator could silently change the owner; here that is impossible.
4. **Atomic sale (STRETCH).** Payment in a stablecoin and the title transfer happen in one transaction, so either both succeed or neither does.
5. **Gasless for users.** The registry pays all fees (fractions of a cent), so owners and buyers never need SOL.

**Map to the four judging criteria (Workshop 1, slide 57):**
1. *Useful:* a buyer on Kleinanzeigen, a real Berlin theft problem (§2).
2. *Solana makes sense:* points 1 to 4 above. Use the workshop's own framing: "wallet-controlled assets, not platform-controlled accounts" (slide 18).
3. *It works:* one complete flow, register → check → transfer → stolen → refused, shown live.
4. *You can explain it:* one slide on what we learned (finality levels, atomic transactions, why the registry is a trust anchor) and one on what comes next (§13).

## 4. Users and roles

| Role | Who | Can do |
|---|---|---|
| **Registry / Shop** | Operator of BikeCheck, standing in for a partner bike shop. Holds the registry keypair. | Register bikes (mint titles), act as freeze authority, pay all fees |
| **Owner** | Person whose wallet holds a title | View their bikes, transfer a title, report stolen, report recovered |
| **Buyer / Public** | Anyone, no wallet needed | Check a bike by frame number or QR code, see status and history |

## 5. Scope

### MUST
1. **Setup script** that creates the registry keypair, funds it on devnet and writes `.env.local`.
2. **Register a bike** (shop page, protected by an admin key). This mints a title to an owner wallet.
3. **Check a bike** by frame number (public page): status, details, current owner (shortened address), ownership history.
4. **Public bike page** with a QR code that links to it (meant to be printed as a sticker on the frame).
5. **My bikes** page (wallet connected): list owned titles.
6. **Transfer** a title to another wallet (gasless).
7. **Report stolen / report recovered** (gasless). Reporting freezes the title, and recovering unfreezes it.
8. **README** with setup, run, demo script and architecture.
9. **Public HTTPS deployment.** Phones in the Phantom browser cannot open `localhost`, so the phone demo needs a public URL. Chosen: Vercel Hobby (free). Gasless transactions use a stateless HMAC ticket instead of server memory, so they work across serverless instances; the rate limit and read cache are per-instance best-effort. Alternative: a small VPS (e.g. Hetzner) behind Caddy (README). Fallback: `npm run dev` on the laptop.

### SHOULD
- Ownership history timeline with Solana Explorer links for every event.
- **Seller proof:** on `/my`, the owner taps "Show proof". The wallet signs the message `bikecheck:proof:<mint>:<unix time>` (`signMessage`, no transaction, no fee). The page shows a QR code to `/bike/<mint>?sig=…&t=…`. The bike page checks the signature against the current owner (`tweetnacl`, already installed with web3.js) and shows "Seller owns this title" if it is valid and less than 5 minutes old.
- Mobile-friendly layout, since the demo runs on phones in the Phantom in-app browser.

### STRETCH
- **Atomic sale:** a buyer pays a demo stablecoin and receives the title in one transaction (see §8.6).

### OUT OF SCOPE
Photos and file uploads, self-registration by owners, user accounts or email, real police integration, mainnet, a custom Rust/Anchor program, a database. Any server state beyond the `.env.local` config must live onchain or in memory.

## 6. Tech stack (fixed)

- **Framework:** Next.js 15 (App Router) + TypeScript, frontend and API routes in one project.
- **Solana libraries:** `@solana/web3.js` v1, `@solana/spl-token` 0.4.x, `@solana/spl-token-metadata`. Use v1, not `@solana/kit`: it is mature, well documented and has every API needed here.
- **Wallet:** `@solana/wallet-adapter-react` + `-react-ui`, with `wallets={[]}` (Wallet Standard auto-detects Phantom, Solflare, Backpack). Render `WalletMultiButton` client-only via `next/dynamic` with `ssr:false`.
- **Other packages:** `qrcode.react` for QR codes, `bs58`, `server-only`.
- **Styling:** plain CSS, no UI framework needed.
- **Install note:** if React 19 causes peer-dependency conflicts, install with `npm install --legacy-peer-deps`.

### 6.1 Architecture (as built)

```mermaid
flowchart LR
  subgraph DEV["User's device · browser"]
    CHECK["/ and /bike/[mint]<br/>buyer checks a bike"]
    MY["/my<br/>owner: transfer, stolen,<br/>recovered, seller proof"]
    SHOP["/shop<br/>shop staff registers a bike"]
    WALLET["Wallet<br/>Phantom, or Privy embedded<br/>wallet (email, passkey)"]
  end

  subgraph VC["Vercel · Next.js server, no database"]
    API["API routes<br/>/api/bike, /api/register,<br/>/api/tx/..."]
    REG["Registry keypair<br/>env secret: mints, freezes,<br/>pays every fee"]
  end

  PRIVY["Privy<br/>login, embedded wallet keys"]
  SOL[("Solana devnet<br/>one Token-2022 title mint<br/>per bike, Memo events")]

  CHECK -- "frame hash, read bike" --> API
  SHOP -- "bike details + admin key" --> API
  MY -- "1 ask for the transaction" --> API
  MY -- "2 sign" --> WALLET
  MY -- "3 signed transaction + ticket" --> API
  WALLET -. "email login only" .-> PRIVY

  API --> REG
  API -- "status, owner, history" --> SOL
  REG -- "signs in step 1, sends in step 3" --> SOL
  MY -- "owned titles" --> SOL
```

- **The chain is the only store.** The title address is computed from the frame number (§7.2), so the server keeps no index and no user table.
- **The registry key never leaves the server.** It signs a transaction in step 1, after every check has passed, so the build step is the only authorization gate. Step 3 is a relay: the ticket shows that the message is one the server built (README, "Gasless signing order").
- **The wallet is swappable.** Phantom and the Privy embedded wallet sign the same transactions; Privy is used only when `NEXT_PUBLIC_PRIVY_APP_ID` is set (§13.3, item 1).

## 7. Onchain design

### 7.1 Frame number → hash
- **Normalize:** uppercase, then remove every character that is not `A–Z` or `0–9`. For example `wbk 1234-ab` becomes `WBK1234AB`.
- **Hash:** `frameHash = sha256("bikecheck:v1:" + normalized)`, as hex. Never store the raw frame number onchain.
- **Same function everywhere:** put the normalize and hash code in one shared module so the browser and the server always produce the same result.

### 7.2 One mint per bike, at a deterministic address (key decision)
- **Address:** each bike's title is a **Token-2022 mint** created at a `createWithSeed` address (set up with transfer + `allocateWithSeed` + `assignWithSeed`, so SOL pre-sent to the address can't block registration):
  - `base` = registry public key
  - `seed` = first 32 hex characters of `frameHash`
  - `programId` = `TOKEN_2022_PROGRAM_ID`
- **Lookup:** `mint = await PublicKey.createWithSeed(registry, seed, TOKEN_2022_PROGRAM_ID)`.
- **Why this approach:**
  - Anyone can compute the title's address straight from a frame number, so no index or database is needed.
  - The same frame number cannot be registered twice: the account already exists and the transaction fails. Handle that case with a clear "already registered" message.

### 7.3 Mint configuration
- **Basics:** `decimals = 0`, supply 1.
- **Authorities:** mint authority = registry, **removed after minting** with `setAuthority` to `null`, so the token is a one-of-one title. **Freeze authority = registry**, used for theft reports.
- **Extensions:** `MetadataPointer` (pointing to the mint itself) + `TokenMetadata`:
  - `name`: `BikeCheck <make> <model>`, truncated to 32 characters
  - `symbol`: `BIKECHECK`
  - `uri`: `""`
  - `additionalMetadata`: `frameHash`, `make`, `model`, `color`, `registeredAt` (ISO date), `verifiedBy` (shop name from env)
- **Sizing:** allocate the account with `getMintLen([MetadataPointer])` and fund it with rent for `mintLen + TYPE_SIZE + LENGTH_SIZE + pack(metadata).length`. This is the standard Token-2022 metadata pattern.
- **Do not use the NonTransferable extension.** Titles must be transferable.

### 7.4 Registration transaction (single transaction, registry signs)
1. transfer (rent top-up) + `allocateWithSeed` + `assignWithSeed` (the mint)
2. `initializeMetadataPointer`
3. `initializeMint` (decimals 0, mint authority = registry, freeze authority = registry)
4. `initialize` token metadata, then `updateField` once for each additional field
5. `createAssociatedTokenAccountIdempotent` for the owner (Token-2022)
6. `mintTo` 1 to the owner's associated token account
7. `setAuthority` MintTokens → `null`
8. Memo: `bikecheck:register:<frameHash>`

If the transaction would exceed the size limit, split the metadata `updateField` calls into a second transaction. If that second transaction fails, the API retries it (setting a field again is safe), so a bike never stays half-registered. The second transaction carries the memo `bikecheck:register-meta`, so the history does not show it as an edit.

### 7.5 Reading state (all from the chain)
- **Exists?** `getAccountInfo(mint)` is not null.
- **Details:** read the Token-2022 metadata from the mint (`getTokenMetadata`).
- **Current owner:** the last token account that received the title (from the history's `postTokenBalances`), then `getAccount(..., TOKEN_2022_PROGRAM_ID)` for `.owner`, amount and frozen. Do not use `getTokenLargestAccounts`: public devnet rate-limits it hard.
- **Stolen?** That token account's `.isFrozen === true`.
- **History:** `getSignaturesForAddress(mint)`, then fetch each parsed transaction and classify it by its memo: `register`, `register-meta`, `transfer`, `stolen`, `recovered`, `sale`, `edit`. Show the oldest event first, with the date and an Explorer link. Count owners from the register and transfer events.
- **Metadata edits are always visible.** The registry stays metadata update authority, so it can change make, model or color after registration. Any later `updateField` must carry the memo `bikecheck:edit:<field>` and shows as "Details changed: <field> (by registry)". Any transaction that touches the mint without a known memo shows as **"Unrecognized change"** with its Explorer link, never hidden. This way a silent edit without a memo still shows up. No edit UI in the MVP; this rule only makes edits visible.

### 7.6 Gasless transaction pattern (used for transfer, stolen, recovered)
1. The browser calls an API route with the action parameters.
2. The server **validates** (see §8), then builds the transaction with `feePayer = registry` and a fresh blockhash, then calls `partialSign(registry)`. It returns the transaction as base64, serialized with `requireAllSignatures:false`.
3. The browser deserializes it, calls `wallet.signTransaction`, sends it with `connection.sendRawTransaction`, then confirms.
4. The registry signature covers the whole message, so the client cannot alter the transaction.

## 8. Features and acceptance criteria

### 8.1 Setup script: `npm run setup` (`scripts/setup.ts`, run with `tsx`)
- Creates the registry keypair in `registry.json`, or reuses it if it exists, and adds the file to `.gitignore`.
- If the balance is under 0.5 SOL, it tries a devnet airdrop. If that fails, it prints the address and tells the user to fund it at https://faucet.solana.com, then exits cleanly.
- Writes `.env.local` with:
  - `NEXT_PUBLIC_RPC_URL` (browser, keyless)
  - `RPC_URL` (server only, optional keyed RPC)
  - `NEXT_PUBLIC_REGISTRY`
  - `NEXT_PUBLIC_SHOP_NAME`
  - `REGISTRY_SECRET_KEY` (JSON array)
  - `ADMIN_KEY` (random)
  - stretch only: `NEXT_PUBLIC_DEMO_USD_MINT`
- Prints the admin URL.
- **Accepted when** running it on a fresh clone produces a working `.env.local`.

### 8.2 Register a bike: `/shop`
- **Admin key:** a password field on the page, kept in `sessionStorage` and sent as the `x-admin-key` header. Never put it in the URL: the URL is visible on the projector, in browser history and in server logs.
- **Form fields:** frame number, make, model, color, owner wallet address. The owner address can be pasted, or filled with a "use my connected wallet" button.
- **API:** `POST /api/register`, which checks the admin key, validates the inputs and sends the transaction from §7.4.
- **On success:** shows a link to the bike page and its QR code.
- **Accepted when:**
  - registering a new frame number creates a title in the owner's wallet, visible on the bike page within ~5 s;
  - registering the same frame number again, even typed differently (`wbk-1234` vs `WBK 1234`), shows "already registered";
  - a wrong admin key returns 401.

### 8.3 Check a bike: `/` and `/bike/[mint]`
- **Home:** a large search box: "Enter the frame number". Submitting it computes the mint address in the browser and navigates to `/bike/<mint>`.
- **`GET /api/bike?mint=` returns:** `{ exists, status: "registered" | "stolen", make, model, color, verifiedBy, registeredAt, owner, ownersCount, history[] }`.
- **Bike page shows:**
  - a big status banner: **green "Registered · Shop-verified"** with the line "Only buy if the seller transfers this title to you", **red "REPORTED STOLEN, do not buy"**, or **grey "Not registered: ask the seller for proof of ownership"**;
  - the details and the current owner (shortened address);
  - the history timeline;
  - a QR code for this page.
- **Accepted when:** each status renders correctly, works without a wallet, and works on a phone.

### 8.4 My bikes: `/my`
- Connect a wallet, then list every Token-2022 account the wallet owns (`getParsedTokenAccountsByOwner` with the Token-2022 program) whose mint has `symbol = BIKECHECK` and metadata update authority = registry.
- **Each bike card offers:** View, Transfer, Report stolen / Report recovered.
- **Accepted when:** a newly registered bike appears and frozen bikes show as stolen.

### 8.5 Transfer, stolen and recovered actions
- **`POST /api/tx/transfer { mint, from, to }`:**
  - Server checks: `from` is the current owner, `to` is a valid address different from `from`, and the bike is not frozen.
  - Builds: `createAssociatedTokenAccountIdempotent` for `to` (paid by the registry), `transferChecked` 1 (authority `from`), and memo `bikecheck:transfer`.
- **`POST /api/tx/stolen { mint, owner, stolen: boolean }`:**
  - Server checks: `owner` is the current owner.
  - Builds: memo `bikecheck:stolen` or `bikecheck:recovered`, **signed by the owner** (memo instruction with the owner as signer key), plus `freezeAccount` or `thawAccount` on the owner's token account (authority: registry).
  - The owner's signature on the memo is the proof that the owner asked for the action.
- **Accepted when:**
  - a transfer moves the title, and the bike page shows the new owner and owner count +1;
  - reporting stolen turns the bike page red and makes any later transfer fail (the API refuses, and the token program would reject it anyway);
  - reporting recovered turns it green again;
  - none of these actions requires the user to hold SOL.

### 8.6 STRETCH: Atomic sale `/sell/[mint]`
- **Demo stablecoin:** the setup script also creates a demo stablecoin mint "dUSD" (6 decimals, registry is mint authority). Add a "Get 100 test dUSD" button for buyers. A demo-owned stablecoin avoids depending on an external USDC faucet. Mention in the README that devnet USDC could replace it.
- **Flow:**
  1. The seller sets a price, and the page shows a QR code linking to `/buy/<offerId>`. Offers need shared state; on Vercel use a signed offer token (like the gasless ticket) or a free KV store, not an in-memory `Map`.
  2. The buyer scans it, connects a wallet and taps "Buy".
  3. The server builds one transaction:
     - `createAssociatedTokenAccountIdempotent` for the buyer's bike account and the seller's dUSD account;
     - `transferChecked` bike seller → buyer;
     - `transferChecked` dUSD buyer → seller;
     - memo `bikecheck:sale:<price>`.
  4. The registry pays the fee and partially signs. The buyer signs, and the server stores the transaction.
  5. The seller's page polls, shows "Buyer accepted, sign now" with a countdown (the blockhash expires in about 60 s), and the seller signs and sends.
  6. If the blockhash expires, the offer resets and both sign again.
- **Accepted when:** after one confirmed transaction the buyer owns the title and the seller holds the dUSD. If the buyer has too little dUSD, the transaction fails and nothing moves.

## 9. Non-functional requirements
- **Network:** devnet only. Show a visible "DEVNET DEMO" badge in the header.
- **No personal data onchain:** no names, emails or raw frame numbers.
- **Secrets:** `REGISTRY_SECRET_KEY` and `ADMIN_KEY` are used only server-side (no `NEXT_PUBLIC_` prefix). Import `server-only` in server modules.
- **Fee protection:** rate-limit the transaction-building routes, for example max 10 requests per minute per IP, using an in-memory map (per instance, best-effort on Vercel).
- **RPC:** the public devnet RPC rate-limits hard, and the history view makes one call per event. Use a free devnet RPC key (Helius or QuickNode) in the server-only `RPC_URL`, and cache `/api/bike` results for ~3 s. `NEXT_PUBLIC_RPC_URL` is inlined into the browser bundle, so it must be keyless or domain-restricted (default: public devnet).
- **Errors:** plain-language messages, for example "This bike is reported stolen and can't be transferred."
- **Mobile:** must work inside the Phantom app's built-in browser. The README explains that phones must open links there, and that Phantom must be switched to devnet or testnet mode.

## 10. Project structure (suggested)
```
scripts/setup.ts
lib/config.ts        public env and constants
lib/frame.ts         normalize + hash + mint address derivation (shared client/server)
lib/bike.ts          read status/owner/history from chain
lib/server.ts        connection, registry keypair, rate limiting (server-only)
app/page.tsx         search
app/bike/[mint]/page.tsx
app/shop/page.tsx
app/my/page.tsx
app/sell/[mint]/page.tsx, app/buy/[offerId]/page.tsx   (stretch)
app/api/register, api/bike, api/tx/transfer, api/tx/stolen, api/sale (stretch)
components/Providers.tsx, WalletButton.tsx, StatusBanner.tsx, History.tsx
```

## 11. Testing checklist (run on devnet before handing over)
1. `npm run setup` works on a fresh clone. `npm run build` passes with no type errors.
1b. One small test for `lib/frame.ts`: `wbk 1234-ab`, `WBK1234AB` and `wbk-1234-AB` give the same hash and the same mint address.
2. Register frame `WBK1234AB` to wallet A, then check that the bike page is green with 1 owner.
3. Register `wbk-1234 ab` again and confirm it shows "already registered".
4. Transfer A → B, then confirm the owner is B with 2 owners.
5. B reports the bike stolen. Confirm the page is red and that a transfer B → A is refused.
6. B reports it recovered. Confirm the page is green.
7. Search an unknown frame number and confirm the grey "not registered" state.
8. Repeat steps 2 and 4 on a phone in the Phantom in-app browser.
9. (Stretch) Run an atomic sale with sufficient and with insufficient dUSD.

## 12. Demo script (about 3 min, for the README)
1. **Problem (30 s):** start with the personal story: "My bike was stolen twice in Berlin." Then the Berlin numbers. "Would you know if the bike you're buying on Kleinanzeigen is stolen?"
2. **Shop registers a bike:** a title lands in the owner's phone wallet.
3. **Buyer checks the frame number:** green, shop-verified, 1 owner.
4. **Sale:** title transfer (or the atomic sale if built). Owner count goes to 2.
5. **Theft:** the owner reports it stolen, the page turns red, and a resale attempt is refused onchain.
6. **Why Solana, limits and next steps (30 s):** see §13.

Prepare 2–3 funded test wallets in advance. The judges want the app shown live, not a video; keep a screen recording only as an emergency backup.

**Let the judges try it:** pre-register two demo bikes (one green, one reported stolen). Put the live URL and both bike QR codes on the last slide, so judges can scan them on their own phones without a wallet.

## 13. Known limitations (state these openly in the pitch)
- **First registration is the trust anchor.** That's why only the registry/shop can mint in the MVP. Self-registration is deliberately out of scope.
- **Frame numbers can be filed off**, and short frame numbers can be guessed from their hash.
- **Freezing relies on the registry as freeze authority**, which is a trusted party.
- **It doesn't stop theft.** It reduces the resale value of stolen bikes.
- **Gap before the theft report.** A thief can sell before the owner reports. The buyer rule ("seller must transfer the title") closes this gap; the stolen flag alone does not.
- **Lost wallet = stuck title.** If an owner loses their wallet, the title cannot move. Real version: the shop re-issues the title after an ID check.
- **Cold start.** Almost no bike has a title today, so most checks show grey. Adoption depends on shops registering bikes at sale.
- **Wallet addresses are public.** Anyone who scans the sticker sees the owner's wallet address and history. Under GDPR a wallet address can be personal data; a real version needs a privacy review (§13.4).

**Prior art to name:** Collector Crypt tokenizes physical trading cards on Solana, but it locks the cards in a vault, so token and item cannot separate. A bike rides around. The frame number is the only link, and that is the weak point to state openly.

**Next steps:** Superteam Germany grant (up to 10K USDG) or the Colosseum hackathon, bike-shop and police coding-event partners, multi-shop registration with shop wallets (§13.1), photo hashes, insurance integration, mainnet.

### 13.1 Roadmap: multi-shop registration with shop wallets
The MVP has one shared `ADMIN_KEY`, so shops cannot be told apart or locked out one by one. Next version:
- **Each shop signs with its own wallet** (e.g. Phantom). No shared secret.
- **Approved-shop list on chain from day one.** The list of approved shop public keys and display names lives in a public onchain account (a small program or list account), not on the BikeCheck server. Every addition and removal is a public, dated transaction, so nobody can quietly add a fake shop.
- **Shared control of the list.** Only a 2-of-3 multisig (a wallet that needs two of three signatures) can change the list, held by independent parties, for example BikeCheck, the ADFC and a bike-shop association. No single party, BikeCheck included, can add or remove a shop alone.
- **Why a list at all.** Without one, anyone could act as a shop, including a thief registering a stolen bike first (see §13, first registration is the trust anchor). The list stays; the goal is that it is public and not controlled by one party.
- **Registration reuses the gasless pattern (§7.6).** The server builds the registration with the registry as fee payer and the shop wallet as a required signer, checks the shop is on the onchain list, returns it with a ticket, and submits after the shop signs. Anyone can re-check a title's shop against the same public list.
- **Provable verifier.** The title metadata stores the shop's public key next to `verifiedBy`, and the shop's signature sits in the registration transaction. Anyone can check which shop verified a bike without trusting BikeCheck.
- **Revocation.** Removing a shop from the onchain list (multisig) stops new registrations. Titles it already issued stay valid and keep its key, so a revoked shop's bikes stay traceable.
- **Unchanged:** the registry stays mint, freeze and metadata-update authority and pays all fees. This remaining central role is stated openly (§13); moving those authorities to the same multisig is a later step.
- **The registry key is also the address base (decide before mainnet).** Every title address is `createWithSeed(registry, frameHash)` (§7.2), so this key can never be rotated: a new key would make every existing frame lookup fail. The authorities can move to a multisig, the base key cannot. Decision to take: keep the base key cold and never rotate it, or let lookups try a list of earlier base keys. The same limit applies to re-issuing a lost title (§13): the address of a frame is already taken, so a re-issue needs a versioned seed.
- **What the shop signature covers.** Registration is two transactions (§7.4). If the shop signs only the first, its signature covers the frame hash, the owner and the name; make, model and color are written by the registry alone. Put the shop key in the first transaction and state this split openly, or have the shop sign both.
- **Read path before mainnet.** A bike read fetches the full history (up to 1,000 signatures, parsed in batches of 10), and anyone can add signatures to a mint for a small fee to slow that read down. With a keyed RPC, read owner and status from one `getTokenLargestAccounts` call and load the history in pages.

### 13.2 Business model
**Rule: buyers and owners never pay.** Checking a bike stays free and needs no wallet or account. Transfers and stolen reports stay gasless.

**Onchain cost per action (measured on devnet; paid by the registry):**

| Action | Cost | Breakdown |
|---|---|---|
| Register a bike | ~0.005 SOL | title mint rent ~0.0035 SOL + owner token account rent ~0.0015 SOL + 2 fees of 0.000005 SOL |
| Transfer | 0.00001 SOL | fee for 2 signatures; the buyer's new token account rent is refunded by closing the seller's |
| Report stolen / recovered | 0.00001 SOL | fee for 2 signatures |
| Check, history, seller proof | free | reads and message signatures only |

Rent is a deposit held by the account, not burned. The title mint keeps its rent for good, because a mint with supply cannot be closed. The registration cost is therefore almost all of the cost of a title's life.

**Who pays: the shop, per bike registered.** The shop pays a fixed fee in EUR per registration, priced above the onchain cost so a SOL price swing does not eat the margin. Alternative for high-volume shops: a monthly subscription with a registration allowance.

**Why a shop would pay (hypotheses, not yet tested with shops):**
- A bike sold with a digital title is a selling point and builds trust with the customer.
- Fewer disputes about ownership when the customer resells or files an insurance claim.
- A possible link to insurers (proof of ownership at purchase), named in §13 as a next step.

**Not in the model:** no fees for buyers or owners, no token of our own, no advertising, no sale of data.

**Open questions:** willingness to pay of Berlin bike shops (interviews needed), the EUR price point, who funds the registry before the first shops sign up (grant, §13 next steps), and the mainnet SOL price at launch.

### 13.3 Next steps and monetisation path
**Main risk in the model:** the shop pays, but the shop gets the least value. Buyers, insurers and bike leasing companies carry the theft risk. The money path follows the risk.

**Blockers before real users (in order):**
1. **Wallets without crypto.** Buyers and owners will not install Phantom. Add email or passkey login with an embedded wallet (for example Privy or Phantom embedded wallets). The wallet is created in the background.
2. **Lost-wallet recovery.** The shop re-issues the title after an ID check, the old title is frozen, and the history shows the re-issue with its memo.
3. **Two trust levels.** Keep "Shop-verified". Add "Owner-claimed" for bikes people already own, backed by a receipt or a police registration number. This grows the number of titled bikes without a shop sale and keeps the first-registration trust anchor visible.
4. **Police report number for stolen reports.** Stops false or spiteful freezes.
5. **Check link for sale ads.** The seller puts a link to the seller proof (§5 SHOULD) in the Kleinanzeigen ad. This brings buyers to BikeCheck at no cost.
6. **Multi-shop registration** (§13.1), after items 1 to 3.
7. **Privacy review before mainnet.** A public wallet address on a sticker can be personal data, and onchain data cannot be deleted. The fix is one address per bike, built together with item 1 (§13.4).

**Monetisation phases:**

| Phase | Who pays | What happens | Goal |
|---|---|---|---|
| 0. Now | Grant | Superteam grant pays the onchain costs | Run 12+ months with no income |
| 1. Validate | Nobody | Interview 10 Berlin shops, free pilot with 2 to 3 shops | Test willingness to pay and the price point |
| 2. Shops | The shop's customer | The shop sells the title as an add-on at sale (hypothesis: €5 to €10) and keeps part of it | The title becomes a margin for the shop, not a cost |
| 3. Volume partners | Leasing companies, manufacturers | Company-bike lessors (for example JobRad, Bikeleasing) and manufacturers register bikes at handover or at the factory | Solves the cold start with thousands of bikes at once |
| 4. Data partners | Insurers, marketplaces | Paid integration: theft-claim checks for insurers, a "checked" badge for marketplaces | Largest revenue line |

**Why leasing first among partners:** the lessor legally owns the bike, loses money on every theft, and resells many bikes when leases end. It has both the problem and the budget.

**What we sell, and what we don't:** title data is public onchain and free to read for anyone. We do not sell data. We sell the approved-shop network, the brand buyers recognise, and ready integrations (API, badge, claim checks) with support. The §13.2 rule stays: buyers and owners never pay.

**First actions:** run the interviews (shops, one lessor, one insurer) to test every hypothesis in §13.2, and build the embedded-wallet login, since no real user can join without it.

### 13.4 Roadmap: privacy (GDPR)
The MVP writes no names onchain, only the owner's wallet address, the frame hash, make, model, color, date, shop name and the event history. A wallet address that can be linked to a person is still personal data, and every sale links it: the seller stands next to the buyer. The devnet demo holds test data only. Before real users:

- **One address per bike.** The embedded wallet (§13.3, item 1) derives a new address from the owner's key for every title. A sticker scan then shows one bike, not the owner's other bikes or funds.
- **Why the addresses stay unlinked.** The registry pays every fee (§7.6), so an owner's addresses never fund each other and share no onchain trace. Never send from one of an owner's addresses to another.
- **The link to the person stays offchain.** Only the wallet service knows which addresses belong to which login. It keeps the list of an owner's addresses, so `/my` reads that list instead of one wallet.
- **Erasure (Art. 17).** On request, the owner transfers or burns the title, then the account and its key are deleted. The addresses stay onchain but point to no one. Say this in the privacy notice: the history of the bike itself cannot be deleted.
- **Nothing personal onchain, ever.** No names, emails, free text, receipts or police registration numbers in metadata or memos. Evidence for "Owner-claimed" titles and stolen reports (§13.3, items 3 and 4) stays offchain.
- **Frame hash stays unkeyed.** A server secret in the hash would stop guessing, but then nobody could check a bike without our server (§3, point 1). Keep it and record the risk in the DPIA.
- **Paperwork before mainnet.** Privacy notice shown at registration (Art. 13), a DPIA (Art. 35), a processor contract with the wallet service (Art. 28), joint-controller terms with shops (Art. 26), and a review by a privacy lawyer.

**Open questions:** validators outside the EU (Chapter V transfers, no settled answer for public chains), the final EDPB blockchain guidelines (02/2025, draft at the time of writing), and whether the chosen wallet service supports several Solana addresses per user with user-only signing.

**Not fixed by this:** the buyer still learns the seller's address for that one bike, and short frame numbers can still be guessed from the hash (§13).

## 14. Deliverables
- Git repository with the README: problem, solution, why Solana, setup in under 5 commands, demo script, architecture diagram (text or Mermaid), limitations.
- `.env.example` (no secrets committed).
- Working local demo (`npm run dev`), and the public HTTPS deployment from MUST 9 with the env variables set (secrets readable only by the app user on the server).
