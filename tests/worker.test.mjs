import test from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_LOCALE, LOCALE_CODES, SITE_URL } from '../src/lib/constants.ts';
import worker from '../src/worker.ts';

const CANONICAL_ORIGIN = SITE_URL;
const WWW_ORIGIN = `https://www.${new URL(SITE_URL).hostname}`;

function createMockEnv(onFetch) {
	return {
		ASSETS: {
			fetch: async (request) => {
				if (onFetch) return onFetch(request);
				return new Response('ok', { status: 200 });
			},
		},
	};
}

test('redirects www host docs requests to apex canonical origin with trailing slash in single 301 hop', async () => {
	const cases = [
		[`${WWW_ORIGIN}/docs`, `${CANONICAL_ORIGIN}/${DEFAULT_LOCALE}/docs/`],
		[`${WWW_ORIGIN}/docs/`, `${CANONICAL_ORIGIN}/${DEFAULT_LOCALE}/docs/`],
		[`${WWW_ORIGIN}/ja/docs/devices/device-schedule`, `${CANONICAL_ORIGIN}/ja/docs/devices/device-schedule/`],
		[`${WWW_ORIGIN}/ja/docs/devices/device-schedule/?q=1`, `${CANONICAL_ORIGIN}/ja/docs/devices/device-schedule/?q=1`],
		[`${WWW_ORIGIN}/_docs_assets/app.css`, `${CANONICAL_ORIGIN}/_docs_assets/app.css`],
	];

	for (const [input, expectedLocation] of cases) {
		const res = await worker.fetch(new Request(input), createMockEnv());
		assert.equal(res.status, 301, `Expected 301 for ${input}`);
		assert.equal(res.headers.get('location'), expectedLocation);
	}
});

test('redirects /docs and /docs/ to canonical default-locale docs with 301 Moved Permanently', async () => {
	for (const input of [`${CANONICAL_ORIGIN}/docs`, `${CANONICAL_ORIGIN}/docs/`, `${CANONICAL_ORIGIN}/docs/?utm=1`]) {
		const expectedSearch = new URL(input).search;
		const res = await worker.fetch(new Request(input), createMockEnv());
		assert.equal(res.status, 301, `Expected 301 for ${input}`);
		assert.equal(res.headers.get('location'), `${CANONICAL_ORIGIN}/${DEFAULT_LOCALE}/docs/${expectedSearch}`);
	}
});

test('redirects docs pages and deep subpages without trailing slash using 301 (never 307)', async () => {
	const paths = [
		...LOCALE_CODES.map((locale) => `/${locale}/docs`),
		'/ja/docs/devices/device-schedule',
		'/pl/docs/plugins/image',
		`/${DEFAULT_LOCALE}/docs/developer-guide/widget-sdk-quickstart?tab=local`,
	];

	for (const pathWithQuery of paths) {
		const url = new URL(`${CANONICAL_ORIGIN}${pathWithQuery}`);
		const res = await worker.fetch(new Request(url.toString()), createMockEnv());
		assert.equal(res.status, 301, `Expected 301 for ${pathWithQuery}, got ${res.status}`);
		assert.equal(res.headers.get('location'), `${CANONICAL_ORIGIN}${url.pathname}/${url.search}`);
	}

	const indexRes = await worker.fetch(
		new Request(`${CANONICAL_ORIGIN}/ja/docs/devices/device-schedule/index.html`),
		createMockEnv()
	);
	assert.equal(indexRes.status, 301);
	assert.equal(indexRes.headers.get('location'), `${CANONICAL_ORIGIN}/ja/docs/devices/device-schedule/`);
});

test('passes canonical trailing-slash pages and static files directly to ASSETS', async () => {
	const passthrough = [
		...LOCALE_CODES.map((locale) => `${CANONICAL_ORIGIN}/${locale}/docs/`),
		`${CANONICAL_ORIGIN}/ja/docs/devices/device-schedule/`,
		`${CANONICAL_ORIGIN}/pl/docs/plugins/image/`,
		`${CANONICAL_ORIGIN}/_docs_assets/style.css`,
		`${CANONICAL_ORIGIN}/pagefind/pagefind.js`,
		`${CANONICAL_ORIGIN}/docs-sitemap.xml`,
		`${CANONICAL_ORIGIN}/docs-sitemap-0.xml`,
	];

	for (const input of passthrough) {
		let forwardedUrl = '';
		const res = await worker.fetch(
			new Request(input),
			createMockEnv((req) => {
				forwardedUrl = typeof req === 'string' ? req : req.url;
				return new Response('asset', { status: 200 });
			})
		);
		assert.equal(res.status, 200, `Expected 200 passthrough for ${input}`);
		assert.equal(forwardedUrl, input);
	}
});
