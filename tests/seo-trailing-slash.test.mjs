import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function walkFiles(dir, extensions) {
	if (!fs.existsSync(dir)) return [];
	const results = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...walkFiles(fullPath, extensions));
		} else if (extensions.some((ext) => entry.name.endsWith(ext))) {
			results.push(fullPath);
		}
	}
	return results;
}

function hasMissingTrailingSlash(pathname) {
	const clean = pathname.split('#')[0].split('?')[0];
	if (!clean || clean === '/') return false;
	const lastSegment = clean.split('/').pop() ?? '';
	if (/\.[a-zA-Z0-9]+$/.test(lastSegment)) return false;
	return !clean.endsWith('/');
}

function findMissingSlashInHtml(html) {
	const violations = [];
	for (const match of html.matchAll(/href="([^"]+)"/g)) {
		const raw = match[1];
		let pathname = raw;
		if (raw.startsWith('https://zenso.ink')) {
			pathname = raw.slice('https://zenso.ink'.length) || '/';
		} else if (!raw.startsWith('/')) {
			continue;
		}
		if (pathname.startsWith('/_docs_assets/') || pathname.startsWith('/pagefind/')) {
			continue;
		}
		if (hasMissingTrailingSlash(pathname)) {
			violations.push(raw);
		}
	}
	return violations;
}

test('Template and i18n sources enforce trailing slashes on internal docs links', () => {
	const sourceFiles = [
		...walkFiles(path.join(ROOT_DIR, 'src/templates'), ['.mdx', '.md']),
		...walkFiles(path.join(ROOT_DIR, 'src/i18n'), ['.json']),
	];

	const violations = [];
	for (const filePath of sourceFiles) {
		const content = fs.readFileSync(filePath, 'utf-8');
		const relPath = path.relative(ROOT_DIR, filePath);
		const matches = [
			...content.matchAll(/\{\{\s*docs_prefix\s*\}\}[a-zA-Z0-9/_-]*(?=[)"'\s#?])/g),
			...content.matchAll(/\/(?:en|pl|ja)\/docs(?:\/[a-zA-Z0-9_-]+)*(?=[)"'\s#?])/g),
		];
		for (const match of matches) {
			const link = match[0];
			if (hasMissingTrailingSlash(link)) {
				violations.push(`${relPath}: ${link}`);
			}
		}
	}

	assert.deepEqual(
		violations,
		[],
		`Found docs source links without trailing slash:\n${violations.join('\n')}`
	);
});

test('Built documentation HTML pages contain zero internal links missing trailing slash', () => {
	const distDir = path.join(ROOT_DIR, 'dist');
	assert.ok(fs.existsSync(distDir), 'dist/ must exist before running SEO HTML checks');

	const htmlFiles = walkFiles(distDir, ['.html']);
	assert.ok(htmlFiles.length > 0, 'Expected built HTML files in dist/');

	const violations = [];
	for (const filePath of htmlFiles) {
		const relPath = path.relative(distDir, filePath);
		const html = fs.readFileSync(filePath, 'utf-8');
		for (const badHref of findMissingSlashInHtml(html)) {
			violations.push(`${relPath} -> ${badHref}`);
		}
	}

	assert.deepEqual(
		violations,
		[],
		`Found built HTML links without trailing slash:\n${violations.join('\n')}`
	);
});
