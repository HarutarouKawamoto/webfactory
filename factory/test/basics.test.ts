import { mkdtemp, readFile, readdir, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fallback404, finishSite, pagePathOf, readHead, sitemapXml, withBasicsMeta } from '../astro/site-basics.mjs';
import { checkBasics, REQUIRED_FILES } from '../src/gates/basics.js';

const page = (title: string, description: string, extraHead = '') =>
  `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>${title}</title><meta name="description" content="${description}">${extraHead}</head><body><main><h1>${title}</h1></main></body></html>`;

const opts = { url: 'https://wf-x.pages.dev/a/', siteName: 'トリワ開発者会議', locale: 'ja_JP' };
const ALL_FILES = new Set<string>(REQUIRED_FILES);

describe('site-basics: OGP and canonical (build step)', () => {
  it('adds canonical and every missing OG/Twitter tag from the page itself', () => {
    const head = readHead(withBasicsMeta(page('A案 | トリワ', '申し込み受付中'), opts));
    expect(head.canonical).toBe('https://wf-x.pages.dev/a/');
    expect(head.meta).toEqual({
      'og:title': 'A案 | トリワ',
      'og:description': '申し込み受付中',
      'og:url': 'https://wf-x.pages.dev/a/',
      'og:site_name': 'トリワ開発者会議',
      'og:locale': 'ja_JP',
      'og:type': 'website',
      'twitter:card': 'summary',
    });
  });

  it('never overwrites what the implementation wrote, and points og:url at its canonical', () => {
    const own = page(
      'トップ',
      '説明',
      '<link rel="canonical" href="https://wf-x.pages.dev/a/"><meta property="og:title" content="自分のOGタイトル">',
    );
    const head = readHead(withBasicsMeta(own, { ...opts, url: 'https://wf-x.pages.dev/' }));
    expect(head.canonical).toBe('https://wf-x.pages.dev/a/');
    expect(head.meta['og:title']).toBe('自分のOGタイトル');
    expect(head.meta['og:url']).toBe('https://wf-x.pages.dev/a/');
  });

  it('is idempotent and invents no copy: no description, no og:description', () => {
    const once = withBasicsMeta(page('T', ''), opts);
    expect(withBasicsMeta(once, opts)).toBe(once);
    expect(readHead(once).meta['og:description']).toBeUndefined();
  });

  it('keeps entities valid inside attributes', () => {
    const head = readHead(withBasicsMeta(page('R&amp;D &quot;会議&quot;', 'x'), opts));
    expect(head.meta['og:title']).toBe('R&amp;D &quot;会議&quot;');
  });

  it('maps dist files to site paths', () => {
    expect(pagePathOf('index.html')).toBe('/');
    expect(pagePathOf(path.join('beans', 'kenya', 'index.html'))).toBe('/beans/kenya/');
    expect(pagePathOf('404.html')).toBe('/404.html');
  });

  it('writes a sorted, deduplicated sitemap', () => {
    expect(sitemapXml(['https://x/b/', 'https://x/', 'https://x/b/'])).toContain(
      '  <url><loc>https://x/</loc></url>\n  <url><loc>https://x/b/</loc></url>\n</urlset>',
    );
  });

  it('the fallback 404 has a CSP meta (the security gate) and nothing the CSP would block', () => {
    const html = fallback404({ title: 'A&B', lang: 'ja' });
    expect(html).toMatch(/<meta http-equiv="content-security-policy" content="default-src 'self'/);
    expect(html).not.toMatch(/<script|<style|\sstyle=/);
    expect(html).toContain('<a href="/">A&amp;Bのトップページへ戻る</a>');
  });
});

describe('site-basics: the post-build pass over dist/', () => {
  async function build(files: Record<string, string>, sitemap = true) {
    const dir = await mkdtemp(path.join(tmpdir(), 'wf-basics-'));
    for (const [rel, html] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(dir, rel)), { recursive: true });
      await writeFile(path.join(dir, rel), html);
    }
    await finishSite(dir, { site: 'https://wf-x.pages.dev', title: 'X', lang: 'ja', locale: 'ja_JP', sitemap });
    return dir;
  }

  it('adds a 404 only when the implementation has none, and lists real pages in the sitemap', async () => {
    const dir = await build({
      'index.html': page('トップ', 'トップの説明', '<link rel="canonical" href="https://wf-x.pages.dev/a/">'),
      'a/index.html': page('A案', 'A案の説明'),
      'hidden/index.html': page('隠し', '隠しの説明', '<meta name="robots" content="noindex">'),
    });
    try {
      expect(await readFile(path.join(dir, '404.html'), 'utf8')).toContain('ページが見つかりません');
      const sitemap = await readFile(path.join(dir, 'sitemap.xml'), 'utf8');
      expect(sitemap.match(/<loc>[^<]+/g)).toEqual(['<loc>https://wf-x.pages.dev/a/']);
      // The 404 gets OG tags but no canonical of its own.
      expect(readHead(await readFile(path.join(dir, '404.html'), 'utf8')).canonical).toBeNull();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("keeps the implementation's own 404 and writes no sitemap for a prototype", async () => {
    const own = page('見つかりません｜X', '独自の404');
    const dir = await build({ 'index.html': page('トップ', '説明'), '404.html': own }, false);
    try {
      expect(await readFile(path.join(dir, '404.html'), 'utf8')).toContain('独自の404');
      expect(await readdir(dir)).not.toContain('sitemap.xml');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('basics gate: static checks', () => {
  const built = (path: string, title: string, description: string, extraHead = '') => ({
    path,
    html: withBasicsMeta(page(title, description, extraHead), {
      ...opts,
      url: `https://wf-x.pages.dev${path}`,
      canonical: path !== '/404.html',
    }),
  });

  it('passes a site with unique titles, descriptions and OG tags', () => {
    expect(checkBasics([built('/', 'トップ', '説明1'), built('/b/', 'B', '説明2')], ALL_FILES)).toEqual([]);
  });

  it('reports missing 404 / robots / favicon', () => {
    expect(checkBasics([built('/', 'T', 'D')], new Set(['404.html']))).toEqual([
      'dist/robots.txt is missing',
      'dist/favicon.svg is missing',
    ]);
  });

  it('reports a page without title, description or OG tags', () => {
    const problems = checkBasics([{ path: '/', html: page('', '') }], ALL_FILES);
    expect(problems).toEqual([
      '/: <title> is missing or empty',
      '/: <meta name="description"> is missing or empty',
      '/: missing og:title, og:description, og:url, og:site_name, og:locale, og:type, twitter:card',
    ]);
  });

  it('reports titles and descriptions shared by several pages', () => {
    const problems = checkBasics(
      [
        built('/beans/a/', '豆の詳細', '同じ説明'),
        built('/beans/b/', '豆の詳細', '同じ説明'),
        built('/', 'トップ', '別'),
      ],
      ALL_FILES,
    );
    expect(problems).toEqual([
      '2 pages share the title "豆の詳細": /beans/a/, /beans/b/',
      '2 pages share the description "同じ説明": /beans/a/, /beans/b/',
    ]);
  });

  it('lets a page that names another page as canonical repeat it (toriwa: "/" -> "/a/")', () => {
    const problems = checkBasics(
      [
        built('/', 'A案', 'A案の説明', '<link rel="canonical" href="https://wf-x.pages.dev/a/">'),
        built('/a/', 'A案', 'A案の説明'),
        built('/404.html', 'A案', 'A案の説明'),
      ],
      ALL_FILES,
    );
    expect(problems).toEqual([]);
  });
});
