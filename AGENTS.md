## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

## SEO & Trailing Slash Invariants

Read [docs/architecture/SEO.md](docs/architecture/SEO.md) before editing templates, i18n copy, routing helpers, `wrangler.jsonc`, or `src/worker.ts`.

- **Always end every internal docs link with a trailing `/`**, both in `src/templates/**/*.mdx` (`{{docs_prefix}}plugins/image/`) and in `src/i18n/{en,pl,ja}.json` (`[Guide](/ja/docs/devices/device-schedule/)`, `{{docs_prefix}}devices/device-schedule/`).
- **Never bypass `src/worker.ts` `301` redirects:** Keep `"main": "src/worker.ts"`, `"binding": "ASSETS"`, and `"run_worker_first": true` in `wrangler.jsonc` so missing-slash subpages return `301` instead of Cloudflare Assets' default `307`.
- **Always run `pnpm build && pnpm test`** before committing so `tests/seo-trailing-slash.test.mjs` checks all freshly built HTML under `dist/`.
