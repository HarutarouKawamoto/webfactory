---
name: archetype-catalog
description: Know-how for data-driven information / catalog sites in the webfactory (many pages from one JSON collection). Use when the archetype is "catalog".
---

# Archetype: catalog

**Value:** swap the data, get a new site. The data file is part of the approved spec
(`sites/<id>/spec/data/<collection>.json`) and is schema-checked by the spec gate.

## Spec

- `data`: `collection`, `key` (slug field), typed `fields`, `minEntries`.
- Entries are fictional but plausible; slugs are lowercase ASCII (`ethiopia-yirgacheffe`).
- Examples: list page shows N items; a filter narrows the list (exact count after filtering);
  a detail page (concrete slug) shows the item's fields; an unknown filter combination shows an
  empty-state message; detail → back to list navigation.

## Implementation

- Import the JSON from `spec/data/` (read-only); never copy it into `src/`.
- List page: static HTML for all items; filtering as a small Preact island **or** progressive
  enhancement over `<a href="?origin=…">` — the full list must render without JS.
- Detail pages via `getStaticPaths()` (the stub already wires it).
- Each item card: `<article>` with an `<h2>`/`<h3>` name, so `article` / `heading` locators work.
- SEO bar is 95: unique title/description per detail page.

## Design

- **Aesthetic:** Curated shopfront / field guide—warm, scannable, tactile hierarchy.
- **Filter UX:** Use clickable pill/chip buttons for low-cardinality filters (e.g., roast level) rather than hiding everything in `<select>` dropdowns; keep live match count prominent. The spec's locators decide the element: if an example targets a `combobox`, keep the `<select>` and style it instead.
- **Item cards:** Never dump attributes as a flat key-value table. Highlight item name, primary badge (e.g., roast/category), flavor/feature tags, and bold price clearly.
- **Visualize attributes (inline SVG, see site-design):** Don't stop at text. Draw ordinal attributes as
  meters (e.g. roast level as 5 steps), multi-axis profiles as a small bar or radar chart, categories as
  shaped badges or pictograms. Keep the tested value as text next to the graphic.
- **Detail pages:** Go beyond a raw spec table—pair a structured summary header with tasting/story prose and a clear "back to catalog" link.
- **Framing:** Brand `<header>` with return-to-list link; `<footer>` with fictional shop details.
