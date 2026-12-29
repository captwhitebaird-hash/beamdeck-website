import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify, parseRss, parseGdelt, merge } from '../scripts/wire.mjs';
const C = JSON.parse(readFileSync(new URL('../content/countries.json', import.meta.url)));
const now = new Date('2026-12-29T12:00:00Z');

test('classifies security and offshore stories', () => {
  assert.deepEqual(classify('Pirates board tanker off Gabon', '', C), { topic: 'security', countries: ['gabon'] });
  assert.deepEqual(classify('New FPSO sails for Angola', '', C), { topic: 'offshore', countries: ['angola'] });
});
test('rejects other regions and land stories', () => {
  assert.equal(classify('Pirates hijack ship off Somalia', '', C), null);
  assert.equal(classify('Gunmen kidnap teachers in Nigeria', '', C), null);
  assert.equal(classify('Nigerian film wins award', '', C), null);
});
test('matches whole words only', () => {
  assert.equal(classify('Ghana leadership report on support', '', C), null);
});
test('parses RSS, strips the aggregator suffix and unsafe links', () => {
  const xml = `<rss><channel><item><title>Navy patrols Gulf of Guinea - Punch</title><link>https://a.test/1</link><pubDate>Mon, 28 Dec 2026 10:00:00 GMT</pubDate><source url="https://p.test">Punch</source></item><item><title>x</title><link>javascript:alert(1)</link></item></channel></rss>`;
  const [a, b] = parseRss(xml, { name: 'G', aggregator: true });
  assert.equal(a.title, 'Navy patrols Gulf of Guinea'); assert.equal(a.source, 'Punch'); assert.equal(a.date, '2026-12-28T10:00:00.000Z');
  assert.equal(b.url, null);
  assert.throws(() => parseRss('<html></html>', { name: 'x' }));
});
test('parses GDELT dates', () => {
  const [a] = parseGdelt(JSON.stringify({ articles: [{ title: 'A , b', url: 'https://a.test', domain: 'a.test', seendate: '20261228T101500Z' }] }));
  assert.equal(a.date, '2026-12-28T10:15:00.000Z'); assert.equal(a.title, 'A, b');
});
test('merge drops duplicates, stale, future and undated items', () => {
  const mk = (title, url, date) => ({ title, url, date, source: 's', summary: '' });
  const out = merge([], [
    mk('Navy ship in Ghana', 'https://a.test/1', '2026-12-28T00:00:00Z'), mk('Navy ship in Ghana!', 'https://a.test/2', '2026-12-28T00:00:00Z'),
    mk('Old navy ship Ghana', 'https://a.test/3', '2025-01-01T00:00:00Z'), mk('Future navy ship Ghana', 'https://a.test/4', '2027-12-28T00:00:00Z'), mk('Undated navy ship Ghana', 'https://a.test/5', null),
  ], C, { now });
  assert.equal(out.length, 1); assert.ok(!('summary' in out[0]));
});
test('sorts navy and agency news by what it is about', () => {
  assert.equal(classify('Nigerian Navy renovates hospital in Plateau', '', C), null);
  assert.equal(classify('NIMASA targets vessel fund disbursement in 2027', '', C).topic, 'shipping');
  assert.equal(classify('Navy clarifies presence of US warships in Nigerian waters', '', C).topic, 'security');
});
test('lists one story once when outlets word it differently', () => {
  const mk = (title, n) => ({ title, url: 'https://a.test/' + n, date: '2026-12-28T00:00:00Z', source: 's', summary: '' });
  const out = merge([], [mk('BP advances deepwater exploration deal offshore Gabon', 1), mk('bp Advances Deepwater Exploration Deal in Gabon as Country Targets New Production Cycle', 2), mk('Shearwater expands seismic activity offshore Gabon', 3)], C, { now });
  assert.equal(out.length, 2);
});
test('exclude list removes items already saved', () => {
  const i = { title: 'Old wreck story', url: 'https://a.test/1', date: '2026-12-28T00:00:00Z', source: 'Paper', topic: 'security', countries: [] };
  assert.equal(merge([i], [], C, { now, exclude: ['old wreck'] }).length, 0);
});
