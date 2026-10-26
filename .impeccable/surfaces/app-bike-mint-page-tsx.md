---
version: 1
slug: "app-bike-mint-page-tsx"
primary_target: "app/bike/[mint]/page.tsx"
related_targets: ["app/page.tsx","app/my/page.tsx","app/shop/page.tsx","app/layout.tsx","app/globals.css"]
---

Scope: whole Bike Pass web app (check, title page, my bikes, shop), desktop and phone. Mode: Operate.
Audience and job: buyer outdoors on a phone, next to the seller, checking one frame number; secondary shop (desktop) and owner (Phantom in-app browser). Jury sees it live on a projector and by scanning QR codes.
Constraints: English, light theme (daylight, projector), status never by colour alone, standard web controls, DEVNET DEMO marker visible.

## Direction contract

THESIS: The bike title looks and reads like an official vehicle title document (German Fahrzeugbrief): a paper title on security-tinted ground, with the status pressed onto it as a rubber stamp. Refuses the category default of a grey app with a coloured banner and stacked white cards.

OWN-WORLD: Security-paper mint-grey ground, deep petrol-ink header band and text, white document paper with a fine guilloche rosette (exact vector geometry) in its top band. Stamp inks carry state: green REGISTERED, red STOLEN, slate NOT REGISTERED / NO HOLDER; amber specimen tag for DEVNET DEMO. DIN-lineage grotesk (Barlow, Barlow Semi Condensed for stamps and the wordmark), tabular numerals, JetBrains Mono only for addresses and title numbers. Form-field density: small uppercase field labels over values on a 2-column grid.

STORY: The buyer types the frame number, sees a title document, reads the stamp in one glance, and follows one plain instruction (only buy if the title moves to you / walk away). History proves it, each line linked to the public record.

FIRST VIEWPORT: Title page on phone: ink header (wordmark, DEVNET tag, wallet), then the document, top band with "Bike Pass title" and the title number, the large rotated stamp with the instruction line directly under it, then make and model. Home: heading, the frame-number field set large in tabular caps with Check, and a three-stamp key explaining the outcomes.

FORM: Pinned by the user (official title paper); seed:c359785bec28d04a (direction pinned by the user; the roll ran afterwards and does not override the pin). Signature move: the status stamp, pressed onto the title with one ink-settle motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
