// The landing page and the pilot app are deployed as two Workers. Links between them go through these helpers so the two
// read as one site. Override the origins with PUBLIC_KOVERR_SITE_ORIGIN and PUBLIC_KOVERR_APP_ORIGIN at build time when a
// custom domain is attached; on localhost both are served by one dev server, so links stay relative.
const siteOrigin = import.meta.env.PUBLIC_KOVERR_SITE_ORIGIN ?? 'https://koverr-privacy-agent.uceiond.workers.dev';
const appOrigin = import.meta.env.PUBLIC_KOVERR_APP_ORIGIN ?? 'https://koverr-mvp.uceiond.workers.dev';
const local = (url: URL) => url.hostname === 'localhost' || url.hostname === '127.0.0.1';

export const isApp = (url: URL) => url.pathname.startsWith('/app/');
export const siteHref = (url: URL, path = '/') => (local(url) || !isApp(url) ? path : siteOrigin + path);
export const appHref = (url: URL, path = '/app/audit/') => (local(url) || isApp(url) ? path : appOrigin + path);
