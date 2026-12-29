// Tells Bing and other IndexNow search engines about pages changed in the last two days.
import { readFile } from 'node:fs/promises';
const { SITE_URL, INDEXNOW_KEY: key } = process.env;
if (!SITE_URL || !key) { console.log('IndexNow skipped: SITE_URL or INDEXNOW_KEY is not set.'); process.exit(0); }
const map = await readFile(new URL('../dist/sitemap.xml', import.meta.url), 'utf8');
const since = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
const urlList = [...map.matchAll(/<loc>(.*?)<\/loc><lastmod>(.*?)<\/lastmod>/g)].filter(m => m[2] >= since).map(m => m[1]);
if (!urlList.length) process.exit(0);
const base = SITE_URL.replace(/\/+$/, '');
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ host: new URL(base).host, key, keyLocation: `${base}/${key}.txt`, urlList }) });
console.log(`IndexNow: ${r.status} for ${urlList.length} URLs`);
