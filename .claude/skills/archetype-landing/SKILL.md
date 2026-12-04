---
name: archetype-landing
description: Know-how for campaign / event landing pages with A/B variants in the webfactory (spec and implementation). Use when the archetype is "landing".
---

# Archetype: landing (campaign / event LP)

**Value:** ship fast and run several message angles at once. Each variant is its own page
(`/a/`, `/b/`) sharing components; `/` links to or picks the default variant.

## Spec

- One page per variant + `variants[]` with the **angle** (e.g. 登壇者推し vs 学び推し).
- Examples per variant: the hero headline (`heading` level 1 text), the primary CTA (`link` or
  `button` name), the event facts (date, place, price as exact text), and the CTA target URL.
- At least one example that proves the variants actually differ (different h1 text).
- "最初の画面で…" musts: per variant, `inViewport: true` on the h1, the lead copy, the event-facts
  region and the primary CTA (1280×720, no scrolling). Text checks alone pass with the facts in the footer.
- Interactive parts (FAQ) are proven on **every** variant, open _and_ close — variants may not share code.

## Implementation

- Components in `src/components/` shared by variants; variant copy in a typed object, not duplicated pages.
- Sections: hero → value props → agenda/speakers → FAQ (`<details>`) → final CTA → footer.
- The hero (h1, lead, facts, CTA) must fit in 1280×720 without scrolling: keep it compact, no tall
  hero images or big top padding.
- Pure static HTML; zero JS unless a section is interactive. Images: inline SVG or CSS, with sizes.
- One `<h1>` per page; CTA is a real `<a href>` (works without JS).
- SEO bar is 95: unique `<title>` + meta description per variant, `lang="ja"`, descriptive link text.

## Design

- **Aesthetic:** Editorial poster—bold typographic contrast, clear section rhythm, intentional whitespace.
- **Above the fold:** At `1280x720`, fit the headline, core event/product meta, primary CTA, and a visual anchor (or lead speaker/feature preview) without pushing key proof below the fold.
- **Section variety:** Alternate layouts across sections (e.g., split hero, hairline-divided schedule, asymmetric speaker grid) instead of repeating identical white cards.
- **Visuals without external images:** Use crisp inline SVGs (geometric motifs, structural dividers, typographic badges) instead of 1-letter initial circles.
- **Don't settle for text (inline SVG, see site-design):** Give the hero a drawn visual anchor built from the
  event's or product's motif. Draw the timetable as a timeline (line + dots), key numbers as large numerals
  with a small chart, and benefits or tracks as pictograms or badges. The tested text stays in HTML.
- **Framing:** Sticky or clean `<header>` with brand name, 2–3 anchor links, and primary CTA; structured `<footer>` with organizer/fictional notice. If the spec counts CTA links by name (e.g. exactly one 「参加を申し込む」), do not add another link with that name in the header — use anchor links or a differently named link.
