import { readFile, writeFile } from 'node:fs/promises';
import { parseRss, parseGdelt, merge } from './wire.mjs';

const json = async p => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const cfg = await json('content/feeds.json'), countries = await json('content/countries.json'), wire = await json('data/wire.json');

// Space out requests to the same host, which otherwise answers HTTP 429.
const turn = {};
const results = await Promise.allSettled(cfg.feeds.map(async f => {
  const host = new URL(f.url).host, n = turn[host] = (turn[host] ?? -1) + 1;
  await new Promise(r => setTimeout(r, n * 4000));
  const r = await fetch(f.url, { signal: AbortSignal.timeout(25000), headers: { 'user-agent': 'NewsWireBot/1.0', accept: 'application/rss+xml, application/json, text/xml, */*' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const body = await r.text();
  return f.type === 'gdelt' ? parseGdelt(body) : parseRss(body, f);
}));
const incoming = [];
results.forEach((r, i) => {
  const n = cfg.feeds[i].name;
  if (r.status === 'fulfilled') { incoming.push(...r.value); console.log(`ok    ${n}: ${r.value.length} items`); }
  else console.warn(`FAIL  ${n}: ${r.reason.cause?.code || r.reason.cause?.message || r.reason.message}`);
});
if (results.every(r => r.status === 'rejected')) { console.error('Every feed failed. data/wire.json left unchanged.'); process.exit(1); }
const items = merge(wire.items, incoming, countries, cfg);
const known = new Set(wire.items.map(i => i.url));
await writeFile(new URL('../data/wire.json', import.meta.url), JSON.stringify({ updated: new Date().toISOString(), items }, null, 1) + '\n');
console.log(`${items.filter(i => !known.has(i.url)).length} new, ${items.length} kept`);
