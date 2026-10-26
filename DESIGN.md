---
name: BikeCheck
description: Check a used bike before you pay for it. A vehicle title on security paper, with the status pressed on as a rubber stamp.
colors:
  ground: "#e3ebe5"
  ground-deep: "#d4e0d8"
  paper: "#fbfdfb"
  paper-wash: "#f4f8f5"
  ink: "#10283b"
  ink-raised: "#1c3b53"
  ink-line: "#4f6d83"
  ink-2: "#3f5566"
  ink-3: "#5b6e7c"
  rule: "#cbd8cf"
  field: "#9fb3a6"
  guilloche: "#9ab8a6"
  link: "#1c4fb5"
  ok: "#17713f"
  ok-deep: "#0f4d2b"
  ok-tint: "#e1f0e6"
  bad: "#b3222a"
  bad-deep: "#951b22"
  slate: "#4e5a64"
  warn: "#8a5a00"
  warn-deep: "#5c3c00"
  warn-tint: "#fbf0d9"
  amber: "#f0b429"
  on-ink: "#fbfdfb"
  on-ink-2: "#b9cbd8"
typography:
  display:
    fontFamily: "Barlow Semi Condensed, Barlow, system-ui, sans-serif"
    fontSize: "clamp(2.1rem, 6.5vw, 3.4rem)"
    fontWeight: 700
    lineHeight: 1.03
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Barlow Semi Condensed, Barlow, system-ui, sans-serif"
    fontSize: "clamp(1.9rem, 5vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.05
  title:
    fontFamily: "Barlow Semi Condensed, Barlow, system-ui, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 500
    lineHeight: 1.5
  instruction:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 600
    lineHeight: 1.35
  label:
    fontFamily: "Barlow Semi Condensed, Barlow, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.01em"
  stamp:
    fontFamily: "Barlow Semi Condensed, Barlow, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.06em"
  stamp-compact:
    fontFamily: "Barlow Semi Condensed, Barlow, system-ui, sans-serif"
    fontSize: "2.6rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.06em"
  instruction-compact:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1.1rem"
    fontWeight: 600
    lineHeight: 1.35
  caption:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 600
    lineHeight: 1.3
  wordmark:
    fontFamily: "Barlow Semi Condensed, Barlow, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.04em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.98rem"
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: "\"tnum\""
rounded:
  tag: "4px"
  stamp-sm: "6px"
  stamp: "8px"
  control: "10px"
  card: "14px"
  sticker: "16px"
spacing:
  field: "0.6rem"
  gutter: "1rem"
  doc-inset-mobile: "1.1rem"
  doc-inset: "1.5rem"
  section: "2.5rem"
  column: "760px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.control}"
    padding: "0 1.15rem"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.ink-raised}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 1.15rem"
    height: "48px"
  button-danger:
    backgroundColor: "{colors.bad}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "0 1.15rem"
    height: "48px"
  button-danger-hover:
    backgroundColor: "{colors.bad-deep}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.7rem 0.85rem"
    height: "48px"
  input-frame-number:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.mono}"
    rounded: "{rounded.control}"
    height: "60px"
  title-document:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "1.2rem 1.5rem 1.5rem"
  title-document-head:
    backgroundColor: "{colors.ground-deep}"
    textColor: "{colors.ink}"
    padding: "1rem 1.5rem 3.2rem"
  stamp-registered:
    textColor: "{colors.ok}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
  stamp-stolen:
    textColor: "{colors.bad}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
  stamp-none:
    textColor: "{colors.slate}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
  specimen-tag:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tag}"
    padding: "0.32rem 0.5rem"
  nav-link:
    textColor: "{colors.on-ink-2}"
    padding: "0.45rem 0"
  nav-link-current:
    textColor: "{colors.on-ink}"
  notice-ok:
    backgroundColor: "{colors.ok-tint}"
    textColor: "{colors.ok-deep}"
    rounded: "{rounded.control}"
    padding: "0.8rem 1rem"
  notice-warn:
    backgroundColor: "{colors.warn-tint}"
    textColor: "{colors.warn-deep}"
    rounded: "{rounded.control}"
    padding: "0.8rem 1rem"
  qr-sticker:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.sticker}"
    padding: "0.9rem 0.9rem 0.8rem"
---

# Design System: BikeCheck

## Overview

**Creative North Star: "The Stamped Title"**

Every screen is a page of an official vehicle title, in the lineage of the German Fahrzeugbrief. The app sits on a mint-grey security-paper ground under a deep petrol-ink header band. The core object is a white title document whose top band carries a fine guilloche wave pattern. The bike's status is not a coloured banner: it is a rubber stamp, rotated a few degrees and pressed onto the paper in one ink-settle motion. Stamp ink colour carries the state, and the stamp's words always say it too.

Density follows a printed form. Small sentence-case condensed field labels sit over plain values on a two-column grid, separated by hairline rules. Numbers are tabular. Monospace is reserved for wallet addresses, title numbers and the frame-number field. The system is built for daylight and a projector: light theme only, high-contrast ink on paper, standard web controls at 48px.

What it refuses is the category default: a grey app with a coloured status banner and a stack of anonymous white cards.

**Key Characteristics:**
- Security-tinted ground, petrol-ink header, white document paper.
- Status as a double-ruled rubber stamp in green, red or slate ink, never colour alone.
- DIN-lineage grotesk pairing: Barlow for reading, Barlow Semi Condensed for labels, headings, stamps and the wordmark.
- Form-field density: sentence-case labels over values, 2-column grid, hairline rules.
- Capitals belong to stamps and frame numbers only; every other label, button and name is sentence case ("BikeCheck", "Frame number").
- One amber specimen tag marks the build as a devnet demo.

## Colors

A cool, low-chroma paper-and-ink palette where the only saturated colours are stamp inks and one amber specimen mark.

### Primary
- **Petrol Ink** (`ink`): the header band, all body text, the primary button and the QR code foreground. The authority colour of the document. **Raised Ink** (`ink-raised`) is its hover state.

### Secondary
- **Registry Green** (`ok`): the REGISTERED stamp, register and transfer dots in the history timeline. `ok-tint` and `ok-deep` form the success notice.
- **Stolen Red** (`bad`): the STOLEN stamp, stolen history events, the danger button, invalid input borders and error text. `bad-deep` is the danger hover.
- **Slate Ink** (`slate`): the NOT REGISTERED stamp. A neutral, official "nothing on file" ink, deliberately not alarming.

### Tertiary
- **Specimen Amber** (`amber`): the DEVNET DEMO tag and the current-page underline in the navigation. Only ever on the ink band.
- **Notice Ochre** (`warn`, `warn-tint`, `warn-deep`): the NO HOLDER stamp (do not buy, but not stolen), warning notices (stale chain data, invalid seller proof), and unrecognised or edited history events.
- **Record Blue** (`link`): links to the public record, focus rings and the text caret.

### Neutral
- **Security Mint** (`ground`): the page ground behind everything.
- **Deep Mint** (`ground-deep`): the document's top band under the guilloche, a tonal step down from the ground.
- **Title Paper** (`paper`): documents, cards, inputs, secondary buttons. Also `on-ink`, text on the ink band.
- **Paper Wash** (`paper-wash`): the history section at the foot of the document, one tonal step off paper.
- **Ink 2 / Ink 3** (`ink-2`, `ink-3`): field labels, ledes, hints and timestamps; placeholders and neutral timeline dots.
- **Mint Rule** (`rule`): hairline dividers between fields, sections and legend rows.
- **Field Line** (`field`): input and secondary-button borders, the timeline spine, the sticker cut line, scrollbar thumb.
- **Guilloche Line** (`guilloche`): stroke colour of the security pattern only.
- **Ink Mist** (`on-ink-2`): inactive navigation links on the ink band.

### Named Rules
**The Stamp Ink Rule.** Green, red and slate exist to mean registered, stolen and nothing-on-file. They appear on stamps, the matching history dots and matching notices, and nowhere decorative.

**The Never By Colour Rule.** Every state carries its word: the stamp's main line and sub-line, the history label, the notice heading. Colour reinforces, it never carries the meaning alone.

**The One Specimen Rule.** Amber marks demo status and the current navigation item on the ink band. It does not appear on the paper.

## Typography

**Display Font:** Barlow Semi Condensed (with Barlow, system-ui)
**Body Font:** Barlow (with system-ui)
**Label/Mono Font:** Barlow Semi Condensed for labels; JetBrains Mono (with ui-monospace) for addresses and title numbers

**Character:** A DIN-lineage grotesk pair that reads like official forms and signage: the condensed cut stamps and labels, the regular cut reads. Mono appears only where a character-exact string has to be compared.

### Hierarchy
- **Display** (700, clamp 2.1–3.4rem, 1.03, -0.01em): the home heading only, max 18ch.
- **Headline** (700, clamp 1.9–2.5rem, 1.05): page titles on My bikes and Shop. The bike's make and model on the title uses the same voice at clamp 1.6–2.1rem.
- **Title** (700, 1.3rem, 1.2): section headings inside documents (History, the stamp key) and title-row names (1.35rem).
- **Body** (500, 17px / 16px under 600px, 1.5): all reading text. Ledes at 1.2rem in `ink-2`.
- **Instruction** (600, 1.2rem, 1.35, balanced): the single plain action line directly beside or under the stamp.
- **Label** (700, 0.85–0.9rem, 1.2, 0.01em, sentence case, condensed, `ink-2`): field labels over values (0.85rem) and form labels (0.9rem).
- **Stamp** (700, uppercase, condensed): 3rem main line on the document (2.6rem on phone, 1.9rem for NOT REGISTERED), 0.95rem small; sub-line 600 at 0.78–0.9rem, 0.14em.
- **Mono** (500, 0.98rem, 1.4): addresses and title links in field values; title number in the document head at 1.05rem, 0.06em; the frame-number field at 1.35rem, 0.08em, uppercase.

### Named Rules
**The Tabular Rule.** Every number that can be compared (dates, owner counts, title numbers, frame numbers) uses tabular figures.

**The Mono Is Evidence Rule.** JetBrains Mono is only for strings a person checks character by character: wallet addresses, title numbers, the frame-number input. Never for headings or decoration.

## Layout

A single centred column, 760px max, with a 1rem side gutter, used for both the ink header and the main content. Main content starts 2rem below the header (1.4rem on phone). Documents and cards stack with 1rem between them; the home frame check sits 2.5rem above the stamp key.

Inside the title document, the inset is 1.5rem (1.1rem under 600px). Fields form a two-column grid with a 1.5rem column gap; each field is a hairline-topped cell with 0.7rem vertical padding. The stamp key on home is a 11rem stamp column beside its explanation, collapsing to one column on phone.

Main breakpoint at 600px: the header stays on one line (wordmark 1.15rem, short "Devnet" tag, nav 0.92rem, 38px wallet button without icon; at 420px and below wordmark 1.02rem, nav 0.84rem; under 360px the tag hides), the frame-number field and Check button stack, form grids collapse to one column and action buttons pair up two per row.

## Elevation & Depth

Depth is physical paper on a tinted ground, not a stack of floating layers. One soft, ink-tinted shadow lifts every paper surface (documents, cards, the frame check, the sticker) just off the ground. Tonal steps inside the document (deep-mint head band, paper body, paper-wash history) separate regions without extra shadow. The stamp uses `mix-blend-mode: multiply` so its ink sits into the guilloche and paper rather than on top of it.

### Shadow Vocabulary
- **Paper lift** (`box-shadow: 0 1px 2px rgb(16 40 59 / 6%), 0 14px 34px -14px rgb(16 40 59 / 22%)`): every paper surface on the ground. The only shadow in the system.

### Named Rules
**The One Sheet Rule.** There is a single elevation: paper on ground. No nested shadows, no hover lifts.

## Shapes

Soft-cornered paper and controls, with a quiet radius ladder: 4px specimen tag, 6px small stamp, 8px stamp, 10px controls and notices, 14px documents and cards, 16px for the QR sticker. Dividers are 1px hairlines in `rule`. Controls take a 1.5px border; the frame-number field a 2px ink border.

The stamp is the one shape with attitude: a 5px double border in its own ink (7px on the document, 3px small), rotated -3deg (-2deg small). The QR sticker carries a 1.5px dashed cut line offset 6px outside it, as if ready to be cut out and stuck to the frame. The guilloche is exact vector geometry: seven interlaced sine strokes (0.7px, `guilloche`) in a 96x84 tile repeated horizontally across the document head.

## Components

### Buttons
Solid, plain, 48px tall and standard.
- **Shape:** gently rounded (10px), 1.5px border.
- **Primary:** petrol ink on paper text, 600 weight, `0 1.15rem` padding. On home the Check button is 60px tall, condensed 700 at 1.15rem.
- **Hover / Focus:** background shifts to raised ink over 0.15s; press moves the button down 1px; focus is a 3px record-blue outline offset 2px. Disabled drops to 50% opacity.
- **Secondary:** paper background, `field` border that turns ink on hover.
- **Danger:** stolen red with white text, deeper red on hover. Used for the stolen report only.

### Chips
- **Specimen tag:** amber block, ink text, condensed 700 at 0.75rem (0.68rem on phone, reading "Devnet"), 4px corners. One per screen, in the header beside the wordmark.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** title paper.
- **Shadow Strategy:** paper lift (see Elevation & Depth).
- **Border:** none; internal regions divide with `rule` hairlines.
- **Internal Padding:** 1.15–1.5rem.

### Inputs / Fields
- **Style:** paper background, 1.5px `field` border, 10px corners, 48px minimum height.
- **Focus:** border turns record blue with a 3px 35% blue outline at offset 0.
- **Error:** `aria-invalid` turns the border stolen red; the error line below is red 600.
- **Frame-number field:** 60px, mono 1.35rem uppercase with 0.08em tracking, 2px ink border. Its placeholder drops to sentence case.

### Navigation
Text links on the ink band in Barlow 600: `on-ink-2` at rest, `on-ink` on hover, and the current page gets `on-ink` plus a 2px amber underline. The wallet button is a 42px outline button on the band labelled "Connect" (38px on phone). The header never wraps: on phone it compresses instead (see Layout).

### Status Stamp (signature)
The status pressed onto the title. Uppercase condensed main line (REGISTERED, STOLEN, NOT REGISTERED, NO HOLDER) over a tracked sub-line (Shop-verified, Title frozen, No title found, Title not held), inside a double rule in the state's ink, rotated -3deg. On the document it overlaps the head band (pulled up 2.4rem), multiplies into the paper and lands with one press: 0.55s from 1.07 scale, 1.2px blur and 70% opacity to rest, on `cubic-bezier(.16, 1, .3, 1)`. Reduced motion shows it at rest. A small variant without the sub-line keys outcomes on home and in title rows.

### Title Document (signature)
The core surface. Deep-mint head band with the guilloche, "BikeCheck title" in condensed sentence case on the left and "No." plus the title number in mono on the right. Then the stamp and instruction, any notice, the bike name and the two-column field grid, and the History timeline on paper wash: a 1px `field` spine with 9px dots filled green for register and transfer, red for stolen, ochre-ringed for unrecognised, each line linked to the explorer.

### Confirm Step
A destructive action (report stolen) never uses a browser dialog: the card's action row is replaced in place by one bold question line and two buttons, the danger action named for what it does ("Yes, freeze title") and Cancel. While the wallet waits, the danger button reads "Waiting for wallet…".

### Wallet Dialog
The wallet library's modal and dropdown are re-skinned as paper: 55% petrol-ink overlay, paper sheet with 14px corners and paper lift, condensed title, wallets as 52px secondary-style rows. When no wallet is detected it states the next step: install Phantom, switch to Devnet, reload.

### QR Sticker
A white 16px-cornered sticker with a "BikeCheck" condensed mark, a 176px ink-on-white QR code and a short caption, surrounded by a dashed cut line. Centred under the document.

## Do's and Don'ts

### Do:
- **Do** show status as a stamp with both lines of text in its ink: `ok` registered, `bad` stolen, `slate` nothing on file.
- **Do** put one plain instruction line right next to the stamp, in instruction weight (600, 1.2rem).
- **Do** lay out record data as sentence-case condensed labels (0.85rem) over values on a 2-column grid with `rule` hairlines.
- **Do** use JetBrains Mono and tabular figures for addresses, title numbers, frame numbers and dates.
- **Do** keep every paper surface on the single paper-lift shadow and 14px corners.
- **Do** keep the DEVNET DEMO specimen tag visible in the header.
- **Do** keep controls at 48px minimum with the 3px record-blue focus outline.

### Don't:
- **Don't** signal status with a coloured banner or colour alone.
- **Don't** use stamp inks (green, red, slate) for decoration, illustration or brand accents.
- **Don't** put amber on the paper; it belongs to the ink band.
- **Don't** use monospace for headings, labels or prose.
- **Don't** add a dark theme; the system is tuned for daylight and projectors.
- **Don't** stack extra shadows or hover lifts on cards; depth is paper on ground.
