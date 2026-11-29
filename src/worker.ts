import { DEFAULT_LOCALE, SITE_URL } from './lib/constants.ts';

interface AssetsBinding {
	fetch: (request: Request | string) => Promise<Response>;
}

interface Env {
	ASSETS: AssetsBinding;
}

const CANONICAL_URL = new URL(SITE_URL);
const CANONICAL_HOST = CANONICAL_URL.hostname;
const WWW_HOST = `www.${CANONICAL_HOST}`;
const DEFAULT_DOCS_PATH = `/${DEFAULT_LOCALE}/docs/`;
const FILE_EXTENSION_RE = /\.[a-zA-Z0-9]+$/;

/** Returns true when a pathname should be canonicalized with a trailing slash. */
export function shouldAddTrailingSlash(pathname: string): boolean {
	if (pathname.endsWith('/')) {
		return false;
	}
	const lastSegment = pathname.split('/').pop() ?? '';
	return !FILE_EXTENSION_RE.test(lastSegment);
}

/** Resolves the canonical URL if a redirect is required, or null to serve the asset. */
function resolveCanonicalRedirect(url: URL): string | null {
	const isWww = url.hostname === WWW_HOST;
	const normalizedPath = url.pathname.endsWith('/index.html')
		? url.pathname.slice(0, -'index.html'.length)
		: url.pathname;
	const isVanityDocs = normalizedPath === '/docs' || normalizedPath === '/docs/';
	const isIndexHtml = normalizedPath !== url.pathname;
	const needsSlash = shouldAddTrailingSlash(normalizedPath);

	if (!isWww && !isVanityDocs && !isIndexHtml && !needsSlash) {
		return null;
	}

	const target = new URL(url.toString());
	target.protocol = 'https:';
	target.hostname = CANONICAL_HOST;
	target.port = '';

	if (isVanityDocs) {
		target.pathname = DEFAULT_DOCS_PATH;
	} else if (needsSlash) {
		target.pathname = `${normalizedPath}/`;
	} else {
		target.pathname = normalizedPath;
	}

	return target.toString();
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const redirectTarget = resolveCanonicalRedirect(new URL(request.url));
		if (redirectTarget) {
			return Response.redirect(redirectTarget, 301);
		}
		return env.ASSETS.fetch(request);
	},
};
