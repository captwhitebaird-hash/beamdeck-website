// Pure functions for the news wire: parse, filter, classify, merge.
import { XMLParser } from 'fast-xml-parser';

const REGION = ['gulf of guinea', 'west africa', 'west african'];
const SECURITY = ['piracy', 'pirate', 'pirates', 'kidnap', 'kidnapped', 'hijack', 'hijacked', 'armed robbery', 'boarded', 'warship', 'warships', 'sea robbers', 'defense coalition', 'defence coalition', 'war risk', 'deep blue project', 'maritime security', 'oil theft', 'smuggling', 'illegal fishing', 'coast guard', 'stowaway', 'stowaways', 'patrol vessel', 'patrol vessels'];
const OFFSHORE = ['fpso', 'flng', 'offshore', 'deepwater', 'deep water', 'subsea', 'drillship', 'first oil', 'oil field', 'gas field', 'oil block', 'lng', 'jack-up', 'final investment decision'];
const MARITIME = ['navy', 'naval', 'nimasa', 'maritime', 'vessel', 'vessels', 'ship', 'ships', 'shipping', 'seafarer', 'seafarers', 'tanker', 'trawler', 'port', 'ports', 'sea'];

// Navy welfare projects and personal news are not maritime coverage.
const NOISE = ['hospital', 'school', 'medical', 'birthday', 'award', 'solar', 'football', 'obituary'];

const has = (text, words) => words.some(w => {
  const i = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${i}($|[^\\p{L}\\p{N}])`, 'iu').test(text);
});

export function classify(title, summary, countries) {
  const text = `${title} ${summary || ''}`;
  if (has(title, NOISE)) return null;
  const found = countries.filter(c => has(text, c.match)).map(c => c.slug);
  if (!found.length && !has(text, REGION)) return null;
  const topic = has(text, SECURITY) ? 'security' : has(text, OFFSHORE) ? 'offshore' : has(text, MARITIME) ? 'shipping' : null;
  // "kidnap" and "smuggling" also appear in land stories, so weak security matches need a sea word.
  if (topic === 'security' && !has(text, [...MARITIME, ...OFFSHORE, 'piracy', 'pirate', 'pirates', 'warship', 'warships', 'coast guard', ...REGION])) return null;
  return topic && { topic, countries: found };
}

const text = v => (v == null ? '' : String(typeof v === 'object' ? v['#text'] ?? '' : v));
const clean = s => text(s).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
export function safeUrl(u) {
  try { const x = new URL(text(u).trim()); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; }
}
const iso = d => { const t = new Date(d); return isNaN(t) ? null : t.toISOString(); };

export function parseRss(xml, feed) {
  const doc = new XMLParser({ ignoreAttributes: false, htmlEntities: true }).parse(xml);
  const items = [doc?.rss?.channel?.item ?? []].flat();
  if (!doc?.rss?.channel) throw new Error('not an RSS document');
  return items.map(i => {
    const source = clean(i.source) || (feed.aggregator ? '' : feed.name);
    let title = clean(i.title);
    if (feed.aggregator && source && title.endsWith(` - ${source}`)) title = title.slice(0, -source.length - 3);
    // Aggregator descriptions only repeat the headline, so they are ignored.
    return { title, url: safeUrl(i.link), date: iso(text(i.pubDate)), source, summary: feed.aggregator ? '' : clean(i.description) };
  });
}

export function parseGdelt(json) {
  const { articles = [] } = JSON.parse(json);
  return articles.map(a => ({
    title: clean(a.title).replace(/ ([,.:;?!%])/g, '$1'), url: safeUrl(a.url), source: clean(a.domain), summary: '',
    date: iso(String(a.seendate).replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z')),
  }));
}

const words = t => new Set(key(t).split(' ').filter(w => w.length > 3));
const similar = (a, b) => { const n = [...a].filter(w => b.has(w)).length; return n >= 3 && n / Math.min(a.size, b.size) >= 0.6; };
const key = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function merge(existing, incoming, countries, { now = new Date(), keepDays = 180, maxItems = 600, exclude = [] } = {}) {
  const oldest = now.getTime() - keepDays * 864e5;
  const seenUrl = new Set(), seenTitle = new Set(), out = [];
  const add = i => {
    const t = Date.parse(i.date);
    if (!i.title || !i.url || !i.source || !(t >= oldest) || t > now.getTime() + 36e5) return;
    if (exclude.some(x => `${i.title} ${i.source}`.toLowerCase().includes(x.toLowerCase()))) return;
    if (seenUrl.has(i.url) || seenTitle.has(key(i.title))) return;
    // The same story from several outlets, within three days, is listed once.
    const w = words(i.title);
    if (out.some(o => Math.abs(Date.parse(o.date) - t) < 3 * 864e5 && similar(w, words(o.title)))) return;
    seenUrl.add(i.url); seenTitle.add(key(i.title)); out.push(i);
  };
  existing.forEach(add);
  for (const { summary, ...i } of incoming) {
    const c = i.title && classify(i.title, summary, countries);
    if (c) add({ ...i, ...c });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, maxItems);
}
