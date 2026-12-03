#!/usr/bin/env node
// Minimal static server for a built site that also applies public/_headers the way
// Cloudflare Pages does — so CSP or header mistakes surface in local/CI tests, not in prod.
// Usage: node factory/testing/serve.mjs <distDir> <port>
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const [distArg, portArg = '4173'] = process.argv.slice(2);
const dist = path.resolve(distArg);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.ico': 'image/x-icon',
};

/** Parse the subset of Cloudflare's _headers format we generate: a path pattern + indented headers. */
async function loadHeaders() {
  try {
    const raw = await readFile(path.join(dist, '_headers'), 'utf8');
    const rules = [];
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      if (!/^\s/.test(line)) rules.push({ pattern: line.trim(), headers: [] });
      else rules.at(-1)?.headers.push(line.trim().split(/:\s*/, 2));
    }
    return rules;
  } catch {
    return [];
  }
}
const rules = await loadHeaders();
const matches = (pattern, url) =>
  new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(url);

async function resolveFile(urlPath) {
  const clean = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  let file = path.join(dist, clean);
  if (!file.startsWith(dist)) return null;
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
    await stat(file);
    return file;
  } catch {
    try {
      const html = `${file}.html`;
      await stat(html);
      return html;
    } catch {
      return null;
    }
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  for (const rule of rules)
    if (matches(rule.pattern, url.pathname)) for (const [k, v] of rule.headers) res.setHeader(k, v);
  const file = await resolveFile(url.pathname);
  if (!file) {
    const notFound = await resolveFile('/404.html');
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(notFound ? await readFile(notFound) : 'Not found');
    return;
  }
  res.setHeader('Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream');
  res.end(await readFile(file));
}).listen(Number(portArg), '127.0.0.1', () => console.log(`serving ${dist} on http://127.0.0.1:${portArg}`));
