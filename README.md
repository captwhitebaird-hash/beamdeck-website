# Beamdeck

Company site for Beamdeck, a maritime logistics and security company, with a Gulf of Guinea news tracker. A static site: every word is in the HTML, so search engines and AI crawlers can read it without running JavaScript.

    npm ci
    npm run fetch    # collect wire headlines into data/wire.json
    npm run build    # write the site to dist/
    npm run check    # links, headings, metadata, structured data
    npm run serve    # http://localhost:4321

## Editing

| To change | Edit |
| --- | --- |
| Home page assessment (weekly) | `content/status.json` |
| Services | `content/services.json` |
| Real photos | Put the file in `static/photos/`, then set `photo` and `photoAlt` in `content/services.json`. It replaces the drawing on that service page |
| News briefs | `content/briefs.json` |
| Incident log, yearly totals | `content/incidents.json`, `content/statistics.json` |
| Guides | `content/guides.json` |
| News feeds, and headlines to hide (`exclude`) | `content/feeds.json` |
| Name, contact details, social profiles, AI training access | `content/site.json` |

`reviewed: null` shows an "Awaiting editor check" note on a brief or guide. After comparing it with its sources, set the date, for example `"reviewed": "2026-12-30"`.

Change `updated` only when the content really changes. Search engines learn to ignore dates that move on their own.

## Publishing with GitHub Pages

The "Update and publish" workflow runs on every push to `main` and every three hours. One-time setup:

1. In Settings, Pages, set the source to GitHub Actions.
2. In the same place, set the custom domain to `www.beamdeckgroup.com`.
3. At the domain company (Qservers), point the `www` CNAME record to `captwhitebaird-hash.github.io`. Leave the MX records alone so email keeps working.
4. When GitHub shows the domain as verified, tick "Enforce HTTPS".

The site needs the custom domain: at the plain `github.io` address its links and styles do not load.

Optional: add an Actions variable `INDEXNOW_KEY` (any 32-character hex string) to notify Bing of new pages.

After launch, submit `/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

Check each feed's terms before commercial use, Google News RSS in particular. The site stores only headline, publisher, date and link.
