import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../src/worker.ts';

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

test('redirects www.zenso.ink docs requests to apex https://zenso.ink with trailing slash in single 301 hop', async () => {
	const cases = [
		['https://www.zenso.ink/docs', 'https://zenso.ink/en/docs/'],
		['https://www.zenso.ink/docs/', 'https://zenso.ink/en/docs/'],
		['https://www.zenso.ink/ja/docs/devices/device-schedule', 'https://zenso.ink/ja/docs/devices/device-schedule/'],
		['https://www.zenso.ink/ja/docs/devices/device-schedule/?q=1', 'https://zenso.ink/ja/docs/devices/device-schedule/?q=1'],
		['https://www.zenso.ink/_docs_assets/app.css', 'https://zenso.ink/_docs_assets/app.css'],
	];

	for (const [input, expectedLocation] of cases) {
		const res = await worker.fetch(new Request(input), createMockEnv());
		assert.equal(res.status, 301, `Expected 301 for ${input}`);
		assert.equal(res.headers.get('location'), expectedLocation);
	}
});

test('redirects /docs and /docs/ to canonical /en/docs/ with 301 Moved Permanently', async () => {
	for (const input of ['https://zenso.ink/docs', 'https://zenso.ink/docs/', 'https://zenso.ink/docs/?utm=1']) {
		const expectedSearch = new URL(input).search;
		const res = await worker.fetch(new Request(input), createMockEnv());
		assert.equal(res.status, 301, `Expected 301 for ${input}`);
		assert.equal(res.headers.get('location'), `https://zenso.ink/en/docs/${expectedSearch}`);
	}
});

test('redirects docs pages and deep subpages without trailing slash using 301 (never 307)', async () => {
	const paths = [
		'/en/docs',
		'/pl/docs',
		'/ja/docs',
		'/ja/docs/devices/device-schedule',
		'/pl/docs/plugins/image',
		'/en/docs/developer-guide/widget-sdk-quickstart?tab=local',
	];

	for (const pathWithQuery of paths) {
		const url = new URL(`https://zenso.ink${pathWithQuery}`);
		const res = await worker.fetch(new Request(url.toString()), createMockEnv());
		assert.equal(res.status, 301, `Expected 301 for ${pathWithQuery}, got ${res.status}`);
		assert.equal(res.headers.get('location'), `https://zenso.ink${url.pathname}/${url.search}`);
	}

	const indexRes = await worker.fetch(
		new Request('https://zenso.ink/ja/docs/devices/device-schedule/index.html'),
		createMockEnv()
	);
	assert.equal(indexRes.status, 301);
	assert.equal(indexRes.headers.get('location'), 'https://zenso.ink/ja/docs/devices/device-schedule/');
});

test('passes canonical trailing-slash pages and static files directly to ASSETS', async () => {
	const passthrough = [
		'https://zenso.ink/en/docs/',
		'https://zenso.ink/ja/docs/devices/device-schedule/',
		'https://zenso.ink/pl/docs/plugins/image/',
		'https://zenso.ink/_docs_assets/style.css',
		'https://zenso.ink/pagefind/pagefind.js',
		'https://zenso.ink/docs-sitemap.xml',
		'https://zenso.ink/docs-sitemap-0.xml',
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
