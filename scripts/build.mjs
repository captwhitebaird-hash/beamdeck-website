import { readFile, writeFile, mkdir, rm, cp, readdir } from 'node:fs/promises';
import { dirname, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoMercator, geoPath, geoGraticule } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { scene } from './scenes.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PREVIEW = process.argv.includes('--preview'); // relative links, for opening from any folder
const OUT = join(ROOT, PREVIEW ? 'preview' : 'dist');
const load = async p => JSON.parse(await readFile(join(ROOT, p), 'utf8'));
const [site, status, countries, stats, incidents, briefs, guides, services, wire] = await Promise.all(
  ['content/site.json', 'content/status.json', 'content/countries.json', 'content/statistics.json', 'content/incidents.json', 'content/briefs.json', 'content/guides.json', 'content/services.json', 'data/wire.json'].map(load));
const SITE_URL = (process.env.SITE_URL || site.url).replace(/\/+$/, '');

const TOPICS = { security: 'Security', offshore: 'Offshore energy', shipping: 'Shipping and ports' };
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const time = d => `<time datetime="${e(d)}">${day(d)}</time>`;
const abs = p => SITE_URL + p;
const by = k => (a, b) => b[k].localeCompare(a[k]);
const country = s => countries.find(c => c.slug === s);
briefs.sort(by('eventDate')); incidents.sort(by('date'));
const maxDate = (...d) => d.flat().filter(Boolean).map(x => x.slice(0, 10)).sort().at(-1);
const latest = maxDate(briefs.map(b => b.updated), guides.map(g => g.updated), wire.updated);
const covered = countries.map(c => ({ ...c, briefs: briefs.filter(b => b.countries.includes(c.slug)), incidents: incidents.filter(i => i.country === c.slug), wire: wire.items.filter(w => w.countries.includes(c.slug)) }))
  .filter(c => c.briefs.length || c.incidents.length || c.wire.length >= 3); // no thin pages
const isCovered = s => covered.some(c => c.slug === s);

const hasContact = !!(site.contactEmail || site.phone);
const address = `${site.address.street}, ${site.address.city}, ${site.address.country}`;
const contactMd = `## Contact\n\n- Email: ${site.contactEmail}\n- Phone: ${site.phone}\n- Office: ${address}\n- Registration: ${site.legalName}, RC ${site.rcNumber}\n`;
const cta = hasContact ? '<p><a class="btn" href="/contact/">Contact Beamdeck</a></p>' : '';
const pages = []; // {path, lastmod, title, md}
const write = async (p, body) => { const f = join(OUT, p); await mkdir(dirname(f), { recursive: true }); await writeFile(f, body); };

// Structured data
const org = { '@type': 'Organization', '@id': abs('/#org'), name: site.name, legalName: site.legalName, url: abs('/'), logo: { '@type': 'ImageObject', url: abs('/logo.png'), width: 900, height: 1002 }, areaServed: [{ '@type': 'Country', name: 'Nigeria' }, { '@type': 'Place', name: 'West African coast' }], identifier: { '@type': 'PropertyValue', name: 'Nigeria CAC registration (RC)', value: site.rcNumber }, description: site.description, knowsAbout: ['Maritime security', 'Offshore technical support', 'Marine logistics', 'Barge and tug services', 'Container barging', 'Bulk cargo loading and discharge', 'Mud tank barges', 'Swamp rig support', 'Gulf of Guinea', 'Nigerian coastal waters', 'Piracy'], makesOffer: services.map(s => ({ '@type': 'Offer', itemOffered: { '@id': abs(`/services/${s.slug}/#service`) } })), telephone: site.phone, contactPoint: { '@type': 'ContactPoint', contactType: 'sales', email: site.contactEmail, telephone: site.phone }, address: { '@type': 'PostalAddress', streetAddress: site.address.street, addressLocality: site.address.city, addressCountry: site.address.countryCode }, ...(site.sameAs.length && { sameAs: site.sameAs }), ...(site.contactEmail && { email: site.contactEmail }) };
const crumbsLd = c => ({ '@type': 'BreadcrumbList', itemListElement: c.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })) });
const listLd = (name, items) => ({ '@type': 'ItemList', name, itemListElement: items.map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/briefs/${b.slug}/`), name: b.title })) });
const cite = s => s.map(x => ({ '@type': 'CreativeWork', name: x.name, ...(x.url && { url: x.url }) }));

async function page({ path, title, desc, body, ld = [], lastmod = latest, crumbs, type = 'website', md, noindex }) {
  const graph = [org, { '@type': 'WebSite', '@id': abs('/#site'), name: site.name, url: abs('/'), publisher: { '@id': abs('/#org') }, inLanguage: 'en' }, ...(crumbs ? [crumbsLd(crumbs)] : []), ...ld];
  const nav = [['/services/', 'Services'], ['/news/', 'News'], ['/incidents/', 'Incidents'], ['/guides/', 'Guides'], ['/about/', 'About'], ...(hasContact ? [['/contact/', 'Contact']] : [])];
  let html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)}</title>${PREVIEW && path === '/' ? `\n<meta name="claude:search" content="Preview of the website of Beamdeck, a maritime logistics and security company, with a Gulf of Guinea security and offshore news tracker. Styled like a nautical chart, with a coastal map, news briefs, an incident log, country pages and guides.">` : ''}
<meta name="description" content="${e(desc)}">
<link rel="canonical" href="${abs(path)}">
<meta name="robots" content="${noindex ? 'noindex' : 'index,follow,max-snippet:-1,max-image-preview:large'}">
${md ? `<link rel="alternate" type="text/markdown" href="${path}index.md">` : ''}
<link rel="alternate" type="application/rss+xml" title="${e(site.name)}" href="/rss.xml">
<meta property="og:site_name" content="${e(site.name)}"><meta property="og:type" content="${type}">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${abs(path)}"><meta property="og:image" content="${abs('/og.png')}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.png" type="image/png"><link rel="apple-touch-icon" href="/emblem.png"><meta name="theme-color" content="#0f1f37">
<link rel="preload" href="/fonts/montserrat.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap"><a class="brand" href="/"><img src="/emblem.png" alt="" width="58" height="58"><span>${e(site.name)}<small>Group Limited</small></span></a><nav aria-label="Main"><ul>${nav.map(([h, t]) => `<li><a href="${h}"${path.startsWith(h) || (h === '/news/' && path.startsWith('/briefs/')) ? ' aria-current="page"' : ''}>${t}</a></li>`).join('')}</ul></nav></div></header>
<main id="main">
${crumbs ? `<div class="wrap" style="padding-top:28px"><p class="crumb">${crumbs.slice(0, -1).map(([n, h]) => `<a href="${h}">${e(n)}</a>`).join(' / ')}</p></div>` : ''}${body}
</main>
<footer><div class="wrap"><div><span class="brand">${e(site.legalName)}</span><p>${e(address)}</p><p><a href="mailto:${e(site.contactEmail)}">${e(site.contactEmail)}</a><br>${e(site.phone)}</p><p>RC ${e(site.rcNumber)}</p><p>Not for navigation or emergencies. In an emergency, contact MDAT-GoG and your flag state.</p></div>
<ul>${services.map(s => `<li><a href="/services/${s.slug}/">${e(s.name)}</a></li>`).join('')}<li><a href="/countries/">News by country</a></li><li><a href="/about/">How we source and check</a></li><li><a href="/guides/how-to-report-a-piracy-incident-gulf-of-guinea/">Report an incident</a></li></ul>
<ul><li><a href="/rss.xml">RSS feed</a></li><li><a href="/data/incidents.csv">Incident data (CSV)</a></li><li><a href="/data/incidents.json">Incident data (JSON)</a></li><li><a href="/llms.txt">llms.txt</a></li></ul></div></footer>
</body>
</html>
`;
  if (PREVIEW) html = html.replace(/(href|src)="(\/[^"]*)"/g, (_, a, h) => {
    const [p, hash = ''] = h.split('#');
    return `${a}="${relative(path, p.endsWith('/') ? p + 'index.html' : p) || 'index.html'}${hash && '#' + hash}"`;
  });
  await write(path.endsWith('/') ? `${path}index.html` : path, html);
  if (md) await write(`${path}index.md`, md);
  if (!noindex) pages.push({ path, lastmod, title, desc, md });
}

// Components
const places = c => c.map(s => isCovered(s) ? `<a href="/countries/${s}/">${e(country(s).name)}</a>` : e(country(s).name)).join(', ');
const sourceLink = s => s.url ? `<a href="${e(s.url)}" rel="noopener">${e(s.name)}</a>` : e(s.name);
const briefItem = b => `<li data-topic="${b.topic}" data-countries="${b.countries.join(' ')}"><h3><a href="/briefs/${b.slug}/">${e(b.title)}</a></h3><p>${e(b.answer)}</p><p class="meta">${e(b.eventLabel)}. ${TOPICS[b.topic]}${b.countries.length ? `, ${places(b.countries)}` : ''}</p></li>`;
const wireItem = w => `<li data-topic="${w.topic}" data-countries="${w.countries.join(' ')}"><h3><a href="${e(w.url)}" rel="noopener">${e(w.title)}</a></h3><p class="meta">${e(w.source)}, ${time(w.date)}. ${TOPICS[w.topic]}</p></li>`;
const list = (items, f) => `<ul class="list">${items.map(f).join('')}</ul>`;
const top = Math.max(...stats.rows.map(r => r.incidents));
const chart = `<ul class="bars" aria-label="${e(stats.title)}">${stats.rows.map(r => `<li${r.partial ? ' class="part"' : ''}><span>${e(r.label)}</span><span class="t"><i style="width:${(r.incidents / top * 80).toFixed(1)}%"></i><b>${r.incidents}</b></span></li>`).join('')}</ul><p class="meta">Incidents reported to the ${e(stats.source)}. The 2026 bar covers nine months, not a full year. <a href="${stats.rows.at(-1).url}">2026 source</a>, <a href="${stats.rows[0].url}">2023 to 2025 source</a>.</p>`;
const incidentTable = rows => `<table class="stack"><thead><tr><th>Date</th><th>Vessel</th><th>Type and area</th><th>What happened</th><th>Source</th></tr></thead><tbody>${rows.map(i => `<tr id="${i.id}"><td data-l="Date">${time(i.date)}${i.dateNote ? `<small>${e(i.dateNote)}</small>` : ''}</td><td data-l="Vessel">${e(i.vessel)}</td><td data-l="Type and area">${e(i.type)}<small>${e(i.area)}</small></td><td data-l="What happened">${e(i.outcome)}</td><td data-l="Source">${i.sources.map(sourceLink).join(', ')}</td></tr>`).join('')}</tbody></table>`;
const reviewNote = x => x.reviewed ? `<p class="meta">Checked against sources on ${time(x.reviewed)}.</p>` : `<p class="note">Awaiting editor check. This was compiled from search summaries of the sources listed above. Confirm figures at the source before relying on them.</p>`;
const wrap = (h, c = '') => `<section class="band ${c}"><div class="wrap">${h}</div></section>`;

// Map, drawn from Natural Earth country shapes
async function map() {
  const topo = JSON.parse(await readFile(join(ROOT, 'node_modules/world-atlas/countries-50m.json'), 'utf8'));
  const W = 1240, H = 720;
  const proj = geoMercator().center([0.5, 0.8]).scale(1560).translate([W / 2, H / 2]).clipExtent([[-60, -60], [W + 60, H + 60]]);
  const path = geoPath(proj).digits(1);
  const shapes = { type: 'GeometryCollection', geometries: topo.objects.countries.geometries.filter(g => g.id !== '654') }; // mid-Atlantic islets sit behind the headline
  const all = feature(topo, shapes);
  const coast = mesh(topo, shapes, (a, b) => a === b);
  const grid = geoGraticule().step([5, 5]).extent([[-30, -20], [30, 20]])();
  const sea = ['equatorial-guinea', 'sao-tome-and-principe'];
  const labels = countries.map(c => {
    const [x, y] = proj(c.at);
    if (x < 30 || x > W - 30 || y < 20 || y > H - 20) return '';
    const words = c.slug === 'sao-tome-and-principe' ? ['São Tomé', 'and Príncipe'] : c.slug === 'equatorial-guinea' ? ['Equatorial', 'Guinea'] : [c.name];
    const t = `<text class="c${sea.includes(c.slug) ? ' sea' : ''}" x="${x.toFixed()}" y="${y.toFixed()}">${words.map((w, i) => `<tspan x="${x.toFixed()}" dy="${i ? '1.05em' : 0}">${e(w)}</tspan>`).join('')}</text>`;
    return isCovered(c.slug) ? `<a href="/countries/${c.slug}/" aria-label="${e(c.name)} news">${t}</a>` : t;
  }).join('');
  const deg = [-15, -10, -5, 0, 5, 10, 15].map(l => { const x = proj([l, 0])[0]; return x > 20 && x < W - 40 ? `<text class="deg" x="${(x + 5).toFixed()}" y="${H - 10}">${l ? Math.abs(l) + '°' + (l < 0 ? 'W' : 'E') : '0°'}</text>` : ''; }).join('');
  const [gx, gy] = proj([1.2, 3.1]);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMaxYMid slice" role="img" aria-label="Map of the Gulf of Guinea coast"><path class="shoal" d="${path(coast)}"/><path class="shoal b" d="${path(coast)}"/><path class="grid" d="${path(grid)}"/><path class="land" d="${path(all)}"/><text class="water" x="${gx.toFixed()}" y="${gy.toFixed()}" text-anchor="middle">Gulf of Guinea</text>${deg}${labels}</svg>`;
}

// Markdown twins
const mdSources = s => `## Sources\n\n${s.map(x => x.url ? `- [${x.name}](${x.url})` : `- ${x.name}`).join('\n')}\n`;
const unchecked = x => x.reviewed ? '' : '\n> Awaiting editor check. Confirm figures at the source.\n';
const briefMd = b => `# ${b.title}\n\n${b.answer}\n\nEvent: ${b.eventLabel}. Published: ${b.published}. Updated: ${b.updated}. URL: ${abs(`/briefs/${b.slug}/`)}\n${unchecked(b)}\n## Key facts\n\n${b.facts.map(f => `- ${f}`).join('\n')}\n\n## Why it matters\n\n${b.why}\n\n${mdSources(b.sources)}`;
const guideMd = g => `# ${g.title}\n\n${g.answer}\n\nUpdated: ${g.updated}. URL: ${abs(`/guides/${g.slug}/`)}\n${unchecked(g)}\n${g.sections.map(s => `## ${s.h}\n\n${s.p.join('\n\n')}${s.chart ? `\n\n| Period | Incidents (IMB) |\n| --- | --- |\n${stats.rows.map(r => `| ${r.label} | ${r.incidents} |`).join('\n')}` : ''}\n`).join('\n')}\n${mdSources(g.sources)}`;

await rm(OUT, { recursive: true, force: true });
await cp(join(ROOT, 'static'), OUT, { recursive: true });
for (const [out, pkg] of [['montserrat', 'montserrat']]) {
  const dir = join(ROOT, `node_modules/@fontsource-variable/${pkg}/files`);
  await mkdir(join(OUT, 'fonts'), { recursive: true });
  await cp(join(dir, (await readdir(dir)).find(f => /-latin-wght-normal\.woff2$/.test(f))), join(OUT, `fonts/${out}.woff2`));
}
if (PREVIEW) await write('style.css', (await readFile(join(OUT, 'style.css'), 'utf8')).replaceAll('url(/', 'url('));

// Services
const serviceLd = s => ({ '@type': 'Service', '@id': abs(`/services/${s.slug}/#service`), name: s.name, serviceType: s.name, description: s.answer, url: abs(`/services/${s.slug}/`), provider: { '@id': abs('/#org') }, areaServed: s.slug === 'maritime-security' ? [{ '@type': 'Country', name: 'Nigeria' }, { '@type': 'Place', name: 'West African coast' }] : { '@type': 'Country', name: 'Nigeria' }, audience: { '@type': 'BusinessAudience', name: s.for } });
// A real photo in static/photos replaces the drawing once content/services.json names it.
const picture = s => s.photo ? `<figure class="pic"><img src="/photos/${e(s.photo)}" alt="${e(s.photoAlt)}"></figure>` : s.picture ? `<figure class="pic"><div class="sky">${scene(s.picture)}</div><figcaption>Illustration</figcaption></figure>` : '';
const offer = s => `<div><h3><a href="/services/${s.slug}/">${e(s.name)}</a></h3><p>${e(s.answer)}</p><p class="meta">For ${e(s.for[0].toLowerCase() + s.for.slice(1))}</p></div>`;
const servicesMd = `## Services\n\n${services.map(s => `- [${s.name}](${abs(`/services/${s.slug}/`)}): ${s.answer}`).join('\n')}\n`;
await page({
  path: '/services/', title: `Barge, tug, mud tank barge and maritime security services in Nigeria | ${site.name}`, desc: site.description, crumbs: [['Home', '/'], ['Services', '/services/']], ld: services.map(serviceLd),
  body: `<div class="wrap stack-l" style="padding-bottom:64px"><h1>Services</h1><p class="answer">${e(site.description)}</p><div class="offer" style="margin-top:36px">${services.map(offer).join('')}</div>${cta}</div>`,
});
for (const s of services) {
  const path = `/services/${s.slug}/`, news = briefs.filter(b => b.topic === s.topic).slice(0, 3);
  await page({
    path, title: `${s.name} in Nigeria | ${site.name}`, desc: s.answer, crumbs: [['Home', '/'], ['Services', '/services/'], [s.name, path]], ld: [serviceLd(s)],
    md: `# ${s.name}\n\n${s.answer}\n\nFor: ${s.for}. Provider: ${site.name}. URL: ${abs(path)}\n\n## What to have ready\n\n${s.ready.map(r => `- ${r}`).join('\n')}\n`,
    body: `<div class="wrap stack-l" style="padding-bottom:64px"><h1>${e(s.name)}</h1><p class="answer">${e(s.answer)}</p>${cta}${picture(s)}<div class="offer" style="margin-top:36px"><div><h2>Who it is for</h2><p>${e(s.for)}.</p></div><div><h2>What to have ready</h2><ul class="facts" style="margin-top:8px">${s.ready.map(r => `<li>${e(r)}</li>`).join('')}</ul></div></div><h2>Useful reading</h2><ul class="facts">${s.reading.map(r => guides.find(g => g.slug === r)).map(g => `<li><a href="/guides/${g.slug}/">${e(g.title)}</a></li>`).join('')}</ul></div>${wrap(`<h2 style="margin-bottom:20px">Latest ${TOPICS[s.topic].toLowerCase()} news</h2>${list(news, briefItem).replace('class="list"', 'class="list three"')}`, 'seabg')}`,
  });
}
if (hasContact) await page({
  path: '/contact/', title: `Contact ${site.name}`, desc: `Contact ${site.name} in Lagos, Nigeria, about barges, tugs, a mud tank barge, technical support or maritime security.`, crumbs: [['Home', '/'], ['Contact', '/contact/']], ld: [{ '@type': 'ContactPage', url: abs('/contact/'), about: { '@id': abs('/#org') } }],
  body: `<div class="wrap stack-l" style="padding-bottom:64px"><h1>Contact ${e(site.name)}</h1>${site.contactEmail ? `<p class="answer">Email <a href="mailto:${e(site.contactEmail)}">${e(site.contactEmail)}</a></p>` : ''}${site.phone ? `<p class="answer">Phone <a href="tel:${e(site.phone.replace(/[^+\d]/g, ''))}">${e(site.phone)}</a></p>` : ''}<h2>Office</h2><p>${e(site.legalName)}<br>${e(address)}</p><p class="meta">RC ${e(site.rcNumber)}</p><p>This is not an emergency line. If a ship is under attack, see <a href="/guides/how-to-report-a-piracy-incident-gulf-of-guinea/">how to report an incident</a>.</p></div>`,
});

// Home
await page({
  path: '/', title: `${site.name} Group: barges, tugs and maritime security in Nigeria`, desc: site.description,
  ld: [...services.map(serviceLd), listLd('Latest briefs', briefs.slice(0, 6))],
  body: `<section class="ops"><div class="wrap"><h1>Barges, tugs and maritime security in Nigerian waters</h1><p>We load and discharge bulk and container cargo, supply a mud tank barge to swamp rigs, support oil companies and provide maritime security.</p><p>${hasContact ? '<a class="btn" href="/contact/">Contact Beamdeck</a>' : '<a class="btn" href="/services/">See our services</a>'}</p></div><div class="scenes">${scene('loading')}${scene('mud')}</div></section>
${wrap(`<div class="offer">${services.map(offer).join('')}</div>`)}
<section class="hero">${await map()}<div class="say"><div class="wrap"><h2>${e(status.headline)}</h2><p>${e(status.text)}</p><p class="meta">Assessment for the week to ${time(status.to)}. Source: ${sourceLink(status.source)}</p></div></div></section>
${wire.items.length ? wrap(`<div class="two"><div><div class="head"><h2>Briefs</h2><a href="/news/">All news</a></div>${list(briefs.slice(0, 6), briefItem)}</div><div><div class="head"><h2>From the wire</h2></div>${list(wire.items.slice(0, 9), wireItem)}</div></div>`)
    : wrap(`<div class="head"><h2>Latest news</h2><a href="/news/">All ${briefs.length} briefs</a></div><div class="cols">${list(briefs.slice(0, 3), briefItem)}${list(briefs.slice(3, 6), briefItem)}</div>`)}
${wrap(`<div class="stack-l"><h2>Gulf of Guinea attacks have dropped sharply in 2026</h2>${chart}<p><a href="/incidents/">See the incident log</a></p></div>`, 'landbg')}
${wrap(`<div class="head"><h2>Common questions</h2><a href="/guides/">All guides</a></div>${list(guides, g => `<li><h3><a href="/guides/${g.slug}/">${e(g.title)}</a></h3><p>${e(g.answer)}</p></li>`).replace('class="list"', 'class="list three"')}`)}`,
  md: `# ${site.name}\n\n${site.description}\n\n${servicesMd}\n## ${status.headline}\n\n${status.text}\n\n## Latest briefs\n\n${briefs.map(b => `- [${b.title}](${abs(`/briefs/${b.slug}/`)}): ${b.answer}`).join('\n')}\n`,
});

// News
await page({
  path: '/news/', title: `Gulf of Guinea maritime and offshore news | ${site.name}`, desc: 'Dated, sourced news on Gulf of Guinea piracy, naval operations, offshore oil and gas, shipping and ports.', crumbs: [['Home', '/'], ['News', '/news/']],
  ld: [{ '@type': 'CollectionPage', name: 'Gulf of Guinea news', url: abs('/news/'), dateModified: latest }, listLd('Briefs', briefs)],
  body: `<section class="band" style="padding-top:0"><div class="wrap"><div class="stack-l" style="margin-bottom:28px"><h1>Gulf of Guinea news</h1><p>Briefs are written by ${e(site.name)} and list their sources. Wire items link straight to the publisher.</p></div>
<form class="tools" id="filter" hidden><label for="q">Search<input id="q" name="q" type="search"></label><label for="topic">Topic<select id="topic" name="topic"><option value="">All topics</option>${Object.entries(TOPICS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><label for="country">Country<select id="country" name="country"><option value="">All countries</option>${covered.map(c => `<option value="${c.slug}">${e(c.name)}</option>`).join('')}</select></label></form><p class="meta" id="count" role="status"></p>
<h2 style="margin-block:20px">Briefs</h2>${list(briefs, briefItem)}${wire.items.length ? `<h2 style="margin-block:44px 6px">From the wire</h2><p class="meta" style="margin-bottom:20px">Collected ${time(wire.updated)}</p>${list(wire.items.slice(0, 200), wireItem)}` : ''}</div></section><script src="/filter.js" defer></script>`,
});

// Briefs
for (const b of briefs) {
  const path = `/briefs/${b.slug}/`;
  const related = briefs.filter(x => x !== b).map(x => [x, (x.topic === b.topic) + 2 * x.countries.filter(c => b.countries.includes(c)).length]).sort((p, q) => q[1] - p[1]).slice(0, 3).map(x => x[0]);
  await page({
    path, title: `${b.title} | ${site.name}`, desc: b.answer, type: 'article', lastmod: b.updated, crumbs: [['Home', '/'], ['News', '/news/'], [b.title, path]], md: briefMd(b),
    ld: [{ '@type': 'NewsArticle', '@id': abs(path) + '#article', headline: b.title, description: b.answer, mainEntityOfPage: abs(path), image: abs('/og.png'), datePublished: b.published, dateModified: b.updated, author: { '@id': abs('/#org') }, publisher: { '@id': abs('/#org') }, articleSection: TOPICS[b.topic], inLanguage: 'en', isAccessibleForFree: true, citation: cite(b.sources), contentLocation: b.countries.length ? b.countries.map(c => ({ '@type': 'Country', name: country(c).name })) : { '@type': 'Place', name: 'Gulf of Guinea' } }],
    body: `<article class="wrap stack-l" style="padding-bottom:64px"><h1 style="max-width:22ch">${e(b.title)}</h1><p class="meta">${e(b.eventLabel)}. ${TOPICS[b.topic]}${b.countries.length ? `, ${places(b.countries)}` : ''}. Brief published ${time(b.published)}${b.updated !== b.published ? `, updated ${time(b.updated)}` : ''}.</p><p class="answer">${e(b.answer)}</p><h2>Key facts</h2><ul class="facts">${b.facts.map(f => `<li>${e(f)}</li>`).join('')}</ul><h2>Why it matters</h2><p>${e(b.why)}</p><h2>Sources</h2><ul class="facts">${b.sources.map(s => `<li>${sourceLink(s)}</li>`).join('')}</ul>${reviewNote(b)}</article>${wrap(`<h2 style="margin-bottom:20px">Related briefs</h2>${list(related, briefItem).replace('class="list"', 'class="list three"')}`, 'seabg')}`,
  });
}

// Incidents
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
await write('data/incidents.json', JSON.stringify({ name: 'Beamdeck Gulf of Guinea incident log', updated: latest, complete: false, incidents, annualTotals: stats }, null, 2));
await write('data/incidents.csv', ['id,date,date_note,vessel,type,country,area,outcome,source_urls', ...incidents.map(i => [i.id, i.date, i.dateNote, i.vessel, i.type, i.country && country(i.country).name, i.area, i.outcome, i.sources.map(s => s.url).join(' ')].map(csvCell).join(','))].join('\n') + '\n');
await page({
  path: '/incidents/', title: `Gulf of Guinea piracy incidents: log and yearly totals | ${site.name}`, desc: 'Gulf of Guinea piracy and armed robbery: 21 incidents in 2025, two from January to September 2026 (IMB), plus a sourced log of individual attacks.', crumbs: [['Home', '/'], ['Incidents', '/incidents/']],
  ld: [{ '@type': 'Dataset', name: 'Gulf of Guinea piracy and armed robbery incident log', description: 'A selected, sourced log of piracy, kidnapping and attempted attacks in the Gulf of Guinea, with yearly incident totals from the ICC International Maritime Bureau. The log is not a complete count.', url: abs('/incidents/'), dateModified: latest, creator: { '@id': abs('/#org') }, isAccessibleForFree: true, temporalCoverage: `${stats.rows[0].period}/..`, spatialCoverage: { '@type': 'Place', name: 'Gulf of Guinea' }, variableMeasured: ['incident date', 'vessel', 'incident type', 'outcome'], distribution: [['text/csv', 'csv'], ['application/json', 'json']].map(([f, x]) => ({ '@type': 'DataDownload', encodingFormat: f, contentUrl: abs(`/data/incidents.${x}`) })) }],
  body: `<div class="wrap stack-l" style="padding-bottom:52px"><h1>Piracy incidents in the Gulf of Guinea</h1><p class="answer">The IMB recorded two incidents from January to September 2026, compared with 21 in 2025, 18 in 2024 and 22 in 2023.</p>${chart}</div>${wrap(`<div class="stack-l"><h2>Incident log</h2><p>These are the incidents ${e(site.name)} has recorded so far. It is a selection, not a complete count, so do not add it up to get a yearly total.</p>${incidentTable(incidents)}<p>Download: <a href="/data/incidents.csv">CSV</a> or <a href="/data/incidents.json">JSON</a></p></div>`)}`,
  md: `# Piracy incidents in the Gulf of Guinea\n\n| Period | Incidents (IMB) |\n| --- | --- |\n${stats.rows.map(r => `| ${r.label} | ${r.incidents} |`).join('\n')}\n\n## Incident log (selection, not a complete count)\n\n${incidents.map(i => `- ${i.date}${i.dateNote ? ` (${i.dateNote})` : ''}: ${i.vessel}. ${i.type}. ${i.area}. ${i.outcome} Source: ${i.sources.map(s => `[${s.name}](${s.url})`).join(', ')}`).join('\n')}\n`,
});

// Countries
await page({
  path: '/countries/', title: `Gulf of Guinea news by country | ${site.name}`, desc: `Maritime security and offshore energy news for ${covered.map(c => c.name).join(', ')}.`, crumbs: [['Home', '/'], ['Countries', '/countries/']],
  body: `<div class="wrap stack-l" style="padding-bottom:64px"><h1>News by country</h1>${list(covered, c => `<li><h3><a href="/countries/${c.slug}/">${e(c.name)}</a></h3>${c.briefs[0] ? `<p>Latest: ${e(c.briefs[0].title)}, ${e(c.briefs[0].eventLabel)}</p>` : c.incidents[0] ? `<p>Latest incident: ${e(c.incidents[0].vessel)}</p>` : ''}</li>`)}</div>`,
});
for (const c of covered) {
  const path = `/countries/${c.slug}/`, sec = c.briefs.filter(b => b.topic === 'security'), off = c.briefs.filter(b => b.topic !== 'security');
  const lead = c.briefs[0]?.answer || (c.incidents[0] ? `${c.incidents[0].vessel}: ${c.incidents[0].outcome}` : `Recent maritime and offshore headlines from ${c.name}.`);
  await page({
    path, title: `${c.name} maritime security and offshore news | ${site.name}`, desc: lead, lastmod: maxDate(c.briefs.map(b => b.updated), c.wire.map(w => w.date)) || latest, crumbs: [['Home', '/'], ['Countries', '/countries/'], [c.name, path]],
    ld: [{ '@type': 'CollectionPage', name: `${c.name} maritime news`, url: abs(path), about: { '@type': 'Country', name: c.name } }, ...(c.briefs.length ? [listLd(`${c.name} briefs`, c.briefs)] : [])],
    body: `<div class="wrap stack-l" style="padding-bottom:64px"><h1>${e(c.name)} maritime security and offshore news</h1><p class="answer">${e(lead)}</p>${sec.length ? `<h2 style="margin-top:40px">Security</h2>${list(sec, briefItem)}` : ''}${off.length ? `<h2 style="margin-top:40px">Offshore energy</h2>${list(off, briefItem)}` : ''}${c.incidents.length ? `<h2 style="margin-top:40px">Logged incidents</h2>${incidentTable(c.incidents)}` : ''}${c.wire.length ? `<h2 style="margin-top:40px">From the wire</h2>${list(c.wire.slice(0, 40), wireItem)}` : ''}</div>`,
  });
}

// Guides
await page({
  path: '/guides/', title: `Gulf of Guinea maritime guides | ${site.name}`, desc: 'Short, sourced answers on Gulf of Guinea safety, geography and incident reporting.', crumbs: [['Home', '/'], ['Guides', '/guides/']],
  body: `<div class="wrap stack-l" style="padding-bottom:64px"><h1>Guides</h1>${list(guides, g => `<li><h3><a href="/guides/${g.slug}/">${e(g.title)}</a></h3><p>${e(g.answer)}</p></li>`)}</div>`,
});
for (const g of guides) {
  const path = `/guides/${g.slug}/`, faq = g.sections.filter(s => s.h.endsWith('?'));
  await page({
    path, title: `${g.title} | ${site.name}`, desc: g.answer, type: 'article', lastmod: g.updated, crumbs: [['Home', '/'], ['Guides', '/guides/'], [g.title, path]], md: guideMd(g),
    ld: [{ '@type': 'Article', headline: g.title, description: g.answer, mainEntityOfPage: abs(path), image: abs('/og.png'), datePublished: '2026-12-29', dateModified: g.updated, author: { '@id': abs('/#org') }, publisher: { '@id': abs('/#org') }, citation: cite(g.sources) }, { '@type': 'FAQPage', mainEntity: [...(g.title.endsWith('?') ? [[g.title, g.answer]] : []), ...faq.map(s => [s.h, s.p.join(' ')])].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
    body: `<article class="wrap stack-l" style="padding-bottom:64px"><h1 style="max-width:24ch">${e(g.title)}</h1><p class="meta">Updated ${time(g.updated)}</p><p class="answer">${e(g.answer)}</p>${g.sections.map(s => `<h2 style="margin-top:36px">${e(s.h)}</h2>${s.p.map(p => `<p>${e(p)}</p>`).join('')}${s.chart ? chart : ''}`).join('')}<h2 style="margin-top:36px">Sources</h2><ul class="facts">${g.sources.map(s => `<li>${sourceLink(s)}</li>`).join('')}</ul>${reviewNote(g)}</article>`,
  });
}

// About
await page({
  path: '/about/', title: `About ${site.name} and how we source news`, desc: `How ${site.name} collects, checks, dates and corrects Gulf of Guinea maritime and offshore news.`, crumbs: [['Home', '/'], ['About', '/about/']],
  ld: [{ '@type': 'AboutPage', url: abs('/about/'), about: { '@id': abs('/#org') } }],
  body: `<article class="wrap stack-l" style="padding-bottom:64px"><h1>About ${e(site.name)}</h1><p class="answer">${e(site.description)}</p>
<img class="lock" src="/logo.png" alt="Beamdeck Group Limited, maritime logistics and security" width="900" height="1002">
<h2>What we do</h2><p>We work for oil companies and maritime operators. See <a href="/services/">our services</a>.</p>
<h2>Why we publish news</h2><p>${e(site.newsDescription)} We also sell security services, so every brief names its sources and you can check the risk picture for yourself.</p>
<h2>Where the news comes from</h2><p>Briefs are written by ${e(site.name)} from named sources, which every brief lists. Wire items are headlines collected automatically from public news feeds. They are sorted by keyword, not read by an editor, and link to the original publisher.</p>
<h2>How dates work</h2><p>Each brief shows when the event happened, or was first reported, separately from when we published. If only the reporting date is known, we say so.</p>
<h2>How we check</h2><p>A brief that an editor has compared with its sources shows the date of that check. A brief that has not been checked says so on the page.</p>
<h2>How we count incidents</h2><p>Yearly totals come from the ICC International Maritime Bureau. Our own log is a selection of incidents, so it will not match those totals.</p>
${site.contactEmail ? `<h2>Corrections</h2><p>Email <a href="mailto:${e(site.contactEmail)}">${e(site.contactEmail)}</a>.</p>` : ''}</article>`,
});
await page({ path: '/404.html', title: `Page not found | ${site.name}`, desc: 'Page not found', noindex: true, body: `<div class="wrap band stack-l"><h1>That page isn’t here</h1><p>Try the <a href="/news/">latest news</a> or the <a href="/incidents/">incident log</a>.</p></div>` });

// Feeds and crawler files
const xml = s => `<?xml version="1.0" encoding="UTF-8"?>\n${s}\n`;
const recent = [...briefs].sort((a, b) => b.published.localeCompare(a.published) || b.eventDate.localeCompare(a.eventDate));
await write('rss.xml', xml(`<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${e(site.name)} Gulf of Guinea news</title><link>${abs('/news/')}</link><description>${e(site.newsDescription)}</description><language>en</language><atom:link href="${abs('/rss.xml')}" rel="self" type="application/rss+xml"/>${recent.slice(0, 50).map(b => `<item><title>${e(b.title)}</title><link>${abs(`/briefs/${b.slug}/`)}</link><guid>${abs(`/briefs/${b.slug}/`)}</guid><pubDate>${new Date(b.published).toUTCString()}</pubDate><category>${TOPICS[b.topic]}</category><description>${e(b.answer)}</description></item>`).join('')}</channel></rss>`));
await write('sitemap.xml', xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(p => `<url><loc>${abs(p.path)}</loc><lastmod>${p.lastmod}</lastmod></url>`).join('')}</urlset>`));
const fresh = briefs.filter(b => Date.now() - Date.parse(b.published) < 2 * 864e5); // Google News sitemaps cover two days
await write('news-sitemap.xml', xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${fresh.map(b => `<url><loc>${abs(`/briefs/${b.slug}/`)}</loc><news:news><news:publication><news:name>${e(site.name)}</news:name><news:language>en</news:language></news:publication><news:publication_date>${b.published}</news:publication_date><news:title>${e(b.title)}</news:title></news:news></url>`).join('')}</urlset>`));
const SEARCH = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Googlebot', 'Bingbot', 'Applebot'];
const TRAIN = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent'];
await write('robots.txt', `# AI search and answer engines\n${SEARCH.map(b => `User-agent: ${b}`).join('\n')}\nAllow: /\n\n# AI model training (set allowAiTraining in content/site.json)\n${TRAIN.map(b => `User-agent: ${b}`).join('\n')}\n${site.allowAiTraining ? 'Allow' : 'Disallow'}: /\n\nUser-agent: *\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\nSitemap: ${abs('/news-sitemap.xml')}\n`);
await write('llms.txt', `# ${site.name}\n\n> ${site.description}\n\n${site.newsDescription}\n\nCurrent assessment (week to ${status.to}): ${status.headline}. ${status.text}\n\nEach brief separates the event date from the publication date and lists its sources. Cite the brief URL together with the original source.\n\n${servicesMd}\n${contactMd}\n## Guides\n\n${guides.map(g => `- [${g.title}](${abs(`/guides/${g.slug}/index.md`)}): ${g.answer}`).join('\n')}\n\n## Briefs\n\n${briefs.map(b => `- [${b.title}](${abs(`/briefs/${b.slug}/index.md`)}): ${b.eventLabel}`).join('\n')}\n\n## Data\n\n- [Incident log](${abs('/incidents/index.md')})\n- [Incident log, CSV](${abs('/data/incidents.csv')})\n- [Incident log, JSON](${abs('/data/incidents.json')})\n\n## Optional\n\n- [Everything in one file](${abs('/llms-full.txt')})\n- [RSS](${abs('/rss.xml')})\n`);
await write('llms-full.txt', pages.filter(p => p.md && p.path !== '/').map(p => p.md).join('\n---\n\n'));
if (process.env.INDEXNOW_KEY) await write(`${process.env.INDEXNOW_KEY}.txt`, process.env.INDEXNOW_KEY);

const age = Math.floor((Date.now() - Date.parse(status.to)) / 864e5);
if (!hasContact) console.warn('WARNING: no contact email or phone in content/site.json, so the Contact page is off.');
if (age > 10) console.warn(`WARNING: home page assessment is ${age} days old. Update content/status.json.`);
console.log(`Built ${pages.length} pages in ${OUT}`);
