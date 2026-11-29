# Zenso Documentation SEO & Routing Architecture

## 1. Canonical Origin & Trailing Slash Policy

- **Canonical origin:** `https://zenso.ink` (apex domain, HTTPS only, never `www.zenso.ink`).
- **Astro config:** `trailingSlash: 'always'` in `astro.config.mjs`.
- **Trailing slash invariant:** Every internal documentation page link MUST end with `/`:
  - In `src/templates/**/*.mdx`: `href="{{docs_prefix}}plugins/image/"` (not `{{docs_prefix}}plugins/image`).
  - In `src/i18n/{en,pl,ja}.json`: `[Device Schedule]({{docs_prefix}}devices/device-schedule/)` and `[Guide](/ja/docs/devices/device-schedule/)`.
  - In `src/lib/constants.ts` and `src/lib/routing.ts`: `getMainSiteUrl()`, `getDocsHome()`, and `localizePath()` always return trailing-slash URLs.
  - Only static assets with file extensions (`.css`, `.js`, `.webp`, `.png`, `.svg`, `.xml`, `.ico`) omit `/`.

## 2. Cloudflare Worker Edge Redirects (`src/worker.ts`)

`wrangler.jsonc` attaches explicit Worker Routes (`zenso.ink/en/docs*`, `zenso.ink/pl/docs*`, `zenso.ink/ja/docs*`, `zenso.ink/docs*`, etc.) directly to `zenso-docs`. Because Cloudflare Worker Routes take precedence over Cloudflare Pages `_middleware.ts`, `zenso-docs` MUST enforce canonical redirects itself:

- `wrangler.jsonc` configures `"main": "src/worker.ts"` and `"assets": { "directory": "./dist", "binding": "ASSETS", "not_found_handling": "404-page", "run_worker_first": true }`.
- Without `src/worker.ts` and `run_worker_first: true`, Cloudflare Workers Static Assets falls back to `auto-trailing-slash`, which responds with **`307 Temporary Redirect`** on deep subpages (causing Google Search Console *Page with redirect* validation noise) and serves `200` on `/docs/`.
- `src/worker.ts` issues single-hop **`301 Moved Permanently`** redirects for:
  1. `www.zenso.ink` -> `https://zenso.ink` (including `/docs` -> `/en/docs/` and adding trailing `/` when needed).
  2. `/docs` and `/docs/` -> `https://zenso.ink/en/docs/`.
  3. Any non-file pathname missing a trailing `/` (e.g. `/ja/docs/devices/device-schedule`) -> `https://zenso.ink/ja/docs/devices/device-schedule/`.
- Canonical trailing-slash pages and static assets pass through to `env.ASSETS.fetch(request)`.

## 3. Sitemaps & Structured Data

- `docsSitemapGenerator()` in `astro.config.mjs` emits `/docs-sitemap.xml` and `/docs-sitemap-0.xml` (all URLs use `https://zenso.ink` and end with `/`).
- `src/lib/seo.ts` generates localized `og:image`, `Organization`, `WebSite`, `BreadcrumbList`, and `TechArticle` JSON-LD (never `FAQPage` in docs, never incomplete `Product`).

## 4. Automated Guards

- `tests/seo-trailing-slash.test.mjs`: Fails if any internal docs link in `src/templates/`, `src/i18n/`, or built `dist/**/*.html` is missing a trailing `/`.
- `tests/worker.test.mjs`: Verifies `src/worker.ts` returns `301` (never `307`) for `www`, `/docs`, `/docs/`, and subpages missing `/`, while passing canonical URLs and assets to `env.ASSETS`.
- `tests/cloudflare-static-assets.test.mjs`: Validates `wrangler.jsonc` Worker + Assets configuration, `docs-sitemap*.xml`, `public/_redirects`, and prohibits unrouted `/images/` paths.
- `tests/sidebar-and-routes.test.mjs` & `tests/zenso-docs.test.mjs`: Verify localized routes, canonical tags, `hreflang`, OG tags, and JSON-LD.

Always run `pnpm build && pnpm test` before committing or deploying (`wrangler deploy`).
