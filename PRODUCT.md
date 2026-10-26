# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: a person buying a used bike from a stranger in Berlin (typically via Kleinanzeigen), standing next to the bike and the seller, checking the frame number on their phone before paying. Secondary: the bike shop registering a bike at sale (desktop, `/shop`), and the owner managing their titles in a phone wallet (`/my`, Phantom in-app browser). The HTW MVP Challenge jury sees the product through the buyer's eyes, live on a projector and on their own phones via QR codes.

## Product Purpose
Gives every bicycle a digital ownership title on Solana, like the registration papers of a car, linked to the frame number. Anyone can check a frame number without an account: registered, how many owners, reported stolen. Owners transfer the title when they sell and freeze it when the bike is stolen. Success: a buyer can tell in seconds whether to walk away, and stolen bikes lose resale value.

## Positioning
The title is held by the owner's wallet, not by a platform account: the registry (shop) can freeze a title but can never move it; only the owner's signature can. Rules (a frozen title cannot move) are enforced by the token program, and the history is public and checkable by anyone. Core buyer rule: "No title in the seller's wallet, no deal."

## Operating Context
- Buyer: outdoors, one hand, possibly bright sunlight, under social pressure from the seller; reads one status at a glance.
- Owner: Phantom in-app browser on a phone, devnet mode; actions are gasless (no SOL needed).
- Shop: desktop, admin key in a password field.
- Demo: 3-minute live pitch at Superteam Germany Workshop 2 (HTW Berlin), projector plus judges' phones scanning QR codes from the last slide.

## Capabilities and Constraints
- Routes: `/` frame-number check, `/bike/[mint]` public title page with status, details, history and QR, `/my` wallet titles with transfer / report stolen / recovered / seller proof, `/shop` registration.
- Statuses: registered (shop-verified), reported stolen, no current holder, not registered; a short-lived stale-data note when Solana is unreachable.
- Solana devnet only; a visible "DEVNET DEMO" marker is required.
- Next.js 15 App Router, plain CSS (no UI framework), Solana wallet-adapter UI for the wallet button.
- No personal data on chain; frame numbers are hashed in the browser.
- UI language: English.

## Brand Commitments
Name "Bike Pass" is fixed. No logo, colors or fonts exist yet.

## Evidence on Hand
- Berlin figures (README, PRD §2): 20,459 bicycle thefts in 2025, 4.9% solved; 6,950 bikes in voluntary police registration (Berlin Senate answer S19-25617). Not yet independently verified by the team.
- Live devnet demo data from e2e runs. No users, testimonials, partners or shops exist; do not invent any.

## Product Principles
1. The status is the answer: a buyer must read safe / stolen / walk away in one glance.
2. Honest over reassuring: "registered" is never presented as "safe" without the title-transfer rule.
3. Works without a wallet or account for anyone checking a bike.
4. Show the proof: every claim links to the public record (Explorer).

## Accessibility & Inclusion
Status must never rely on color alone (outdoor glare, color-blind buyers); text labels carry the meaning. Large touch targets for one-handed phone use.
