// Checks the built site: links, headings, metadata and structured data.
import { readFile, readdir, access } from 'node:fs/promises';
import { join } from 'node:path';
const root = new URL('../dist', import.meta.url).pathname, bad = [];
const files = (await readdir(root, { recursive: true })).filter(f => f.endsWith('.html'));
const titles = new Map();
for (const f of files) {
  const h = await readFile(join(root, f), 'utf8'), fail = m => bad.push(`${f}: ${m}`);
  if ((h.match(/<h1[ >]/g) || []).length !== 1) fail('needs exactly one h1');
  const t = h.match(/<title>(.*?)<\/title>/)[1]; if (titles.has(t)) fail(`same title as ${titles.get(t)}`); titles.set(t, f);
  if (!/<meta name="description" content="[^"]{10,}/.test(h)) fail('no description');
  if (/undefined|\[object Object\]|>NaN/.test(h)) fail('broken value in the HTML');
  try { JSON.parse(h.match(/ld\+json">(.*?)<\/script>/s)[1]); } catch { fail('invalid JSON-LD'); }
  for (const [, u] of h.matchAll(/(?:href|src)="(\/[^"#]*)/g)) await access(join(root, u.endsWith('/') ? u + 'index.html' : u)).catch(() => fail(`dead link ${u}`));
}
for (const f of ['robots.txt', 'llms.txt', 'llms-full.txt', 'sitemap.xml', 'rss.xml', 'og.png', 'logo.png']) await access(join(root, f)).catch(() => bad.push(`missing ${f}`));
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`${files.length} pages OK`);
