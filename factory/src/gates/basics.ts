import { OG_KEYS, readHead } from '../../astro/site-basics.mjs';

/**
 * Static half of the `basics` gate: what every built site must have, judged from dist/ alone.
 * Pure, so the rules are unit-tested without a build. (The browser half — no horizontal overflow
 * at 375px — is factory/testing/basics.spec.ts.)
 */
export interface BuiltPage {
  /** Site path: "/", "/a/", "/404.html". */
  path: string;
  html: string;
}

export const REQUIRED_FILES = ['404.html', 'robots.txt', 'favicon.svg'] as const;

const decode = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** Path the page declares as canonical, or its own path. */
function canonicalPath(page: BuiltPage, canonical: string | null): string {
  if (!canonical) return page.path;
  try {
    return new URL(canonical, 'https://site.invalid').pathname;
  } catch {
    return page.path;
  }
}

export function checkBasics(pages: BuiltPage[], files: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const f of REQUIRED_FILES) if (!files.has(f)) problems.push(`dist/${f} is missing`);

  const titles = new Map<string, string[]>();
  const descriptions = new Map<string, string[]>();
  for (const page of pages) {
    const head = readHead(page.html);
    if (!head.title) problems.push(`${page.path}: <title> is missing or empty`);
    if (!head.description) problems.push(`${page.path}: <meta name="description"> is missing or empty`);
    const missingOg = OG_KEYS.filter((k) => !head.meta[k]);
    if (missingOg.length) problems.push(`${page.path}: missing ${missingOg.join(', ')}`);
    // A page that names another page as canonical (e.g. "/" -> "/a/") may repeat that page's title.
    if (page.path === '/404.html' || canonicalPath(page, head.canonical) !== page.path) continue;
    if (head.title) titles.set(decode(head.title), [...(titles.get(decode(head.title)) ?? []), page.path]);
    if (head.description)
      descriptions.set(decode(head.description), [...(descriptions.get(decode(head.description)) ?? []), page.path]);
  }
  for (const [what, map] of [
    ['title', titles],
    ['description', descriptions],
  ] as const) {
    for (const [value, paths] of map) {
      if (paths.length > 1) problems.push(`${paths.length} pages share the ${what} "${value}": ${paths.join(', ')}`);
    }
  }
  return problems;
}
