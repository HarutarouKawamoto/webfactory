// Factory-owned Astro integration: the basics every generated site gets without any AI work.
// Imported by each site's generated astro.config.mjs; the implementation stage cannot change it.
//
// After the build it
//  - writes dist/404.html when the site has no src/pages/404.astro of its own (the implementation's wins),
//  - adds the canonical link and Open Graph / Twitter tags a page does not set itself (never overwrites),
//  - writes dist/sitemap.xml (not for prototypes, which are noindex).
// Meta/link tags carry no script or style, so Astro's CSP hashes are unaffected.
//
// Plain ESM with no dependencies: Astro loads it from the config, and the `basics` gate imports the
// same head parser so the gate and the build agree on what a page declares.
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const security = JSON.parse(readFileSync(path.join(here, '..', 'policy', 'security.json'), 'utf8'));

const ATTR = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;

/** Attributes of one start tag, lower-cased names. */
function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(ATTR)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return out;
}

/** `<head>` of an HTML document (everything before the first `</head>`). */
const headOf = (html) => {
  const end = html.search(/<\/head\s*>/i);
  return end < 0 ? html : html.slice(0, end);
};

/**
 * What a page declares in its head.
 * @returns {{ title: string | null, description: string | null, canonical: string | null,
 *   robots: string | null, meta: Record<string, string> }}  meta: og:* / twitter:* by property or name
 */
export function readHead(html) {
  const head = headOf(html);
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1].trim() ?? null;
  const meta = {};
  let description = null;
  let robots = null;
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(tag);
    const key = (a.property ?? a.name ?? '').toLowerCase();
    if (key === 'description') description = (a.content ?? '').trim();
    else if (key === 'robots') robots = (a.content ?? '').trim();
    else if (key.startsWith('og:') || key.startsWith('twitter:')) meta[key] = (a.content ?? '').trim();
  }
  let canonical = null;
  for (const [tag] of head.matchAll(/<link\b[^>]*>/gi)) {
    const a = attrs(tag);
    if ((a.rel ?? '').toLowerCase().split(/\s+/).includes('canonical')) canonical = a.href ?? '';
  }
  return { title, description, canonical, robots, meta };
}

/** dist-relative file -> site path: index.html -> /, a/index.html -> /a/, 404.html -> /404.html */
export function pagePathOf(relFile) {
  const posix = relFile.split(path.sep).join('/');
  if (posix === 'index.html') return '/';
  if (posix.endsWith('/index.html')) return `/${posix.slice(0, -'index.html'.length)}`;
  return `/${posix}`;
}

const escAttr = (s) => s.replace(/&(?![a-zA-Z]+;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;').replace(/"/g, '&quot;');
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The tags a page should carry; the page's own values always win. */
export const OG_KEYS = ['og:title', 'og:description', 'og:url', 'og:site_name', 'og:locale', 'og:type', 'twitter:card'];

/**
 * Add the canonical link and the OG/Twitter tags a page does not set itself.
 * Pure: same input, same output. A page without a title or description gets no og tag for it —
 * the `basics` gate reports the missing source instead of the factory inventing copy.
 */
export function withBasicsMeta(html, { url, siteName, locale, canonical: addCanonical = true }) {
  const head = readHead(html);
  const tags = [];
  if (addCanonical && head.canonical === null) tags.push(`<link rel="canonical" href="${escAttr(url)}">`);
  const want = {
    'og:title': head.title,
    'og:description': head.description,
    'og:url': head.canonical || url,
    'og:site_name': siteName,
    'og:locale': locale,
    'og:type': 'website',
    'twitter:card': 'summary',
  };
  for (const key of OG_KEYS) {
    const value = want[key];
    if (key in head.meta || !value) continue;
    const attr = key.startsWith('og:') ? 'property' : 'name';
    tags.push(`<meta ${attr}="${key}" content="${escAttr(value)}">`);
  }
  if (!tags.length) return html;
  const at = html.search(/<\/head\s*>/i);
  if (at < 0) return html;
  return `${html.slice(0, at)}${tags.join('')}${html.slice(at)}`;
}

/** A plain, CSP-compliant 404 page (no script, no style) for sites that do not design their own. */
export function fallback404({ title, lang }) {
  const csp = security.cspDirectives.join('; ');
  const name = escText(title);
  return `<!doctype html>
<html lang="${escAttr(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="content-security-policy" content="${escAttr(csp)}">
<title>ページが見つかりません｜${name}</title>
<meta name="description" content="${escAttr(`お探しのページは見つかりませんでした。${title}のトップページからお探しください。`)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
</head>
<body>
<main>
<h1>ページが見つかりません</h1>
<p>お探しのページは移動したか、削除された可能性があります。</p>
<p><a href="/">${name}のトップページへ戻る</a></p>
</main>
</body>
</html>
`;
}

/** sitemap.xml for absolute URLs (deduplicated and sorted, so the output is deterministic). */
export function sitemapXml(urls) {
  const rows = [...new Set(urls)].sort().map((u) => `  <url><loc>${escText(u)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows.join('\n')}
</urlset>
`;
}

async function htmlFiles(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith('.html'))
    .map((e) => path.relative(dir, path.join(e.parentPath, e.name)))
    .sort();
}

/** The post-build pass over dist/. */
export async function finishSite(distDir, { site, title, lang, locale, sitemap }) {
  const notFound = path.join(distDir, '404.html');
  if (!existsSync(notFound)) await writeFile(notFound, fallback404({ title, lang }));
  const urls = [];
  for (const rel of await htmlFiles(distDir)) {
    const file = path.join(distDir, rel);
    const pagePath = pagePathOf(rel);
    const url = new URL(pagePath, site).href;
    const is404 = pagePath === '/404.html';
    const html = await readFile(file, 'utf8');
    // A 404 has no canonical URL of its own.
    const next = withBasicsMeta(html, { url, siteName: title, locale, canonical: !is404 });
    if (next !== html) await writeFile(file, next);
    const head = readHead(next);
    if (is404 || /noindex/i.test(head.robots ?? '')) continue;
    urls.push(head.canonical ? new URL(head.canonical, site).href : url);
  }
  if (sitemap) await writeFile(path.join(distDir, 'sitemap.xml'), sitemapXml(urls));
}

/**
 * @param {{ title: string, lang: string, locale: string, sitemap: boolean }} options from spec.json
 */
export default function siteBasics(options) {
  let site = '';
  return {
    name: 'webfactory:site-basics',
    hooks: {
      'astro:config:done': ({ config }) => {
        site = config.site ?? '';
      },
      'astro:build:done': async ({ dir }) => {
        if (!site) throw new Error('webfactory:site-basics needs `site` in astro.config.mjs');
        await finishSite(fileURLToPath(dir), { ...options, site });
      },
    },
  };
}
