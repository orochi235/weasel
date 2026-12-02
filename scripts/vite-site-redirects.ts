import type { Plugin } from 'vite';
import ports from './dev-ports.json' with { type: 'json' };

const FROM = '/weasel/forge';
const TO = '/weasel/docs/ui/forge/';

/** The page the built site serves at `/weasel/forge/`. It is a static host, so the page itself moves on, query and hash kept. */
export const REDIRECT_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>weaselforge</title>
    <link rel="canonical" href="${TO}" />
    <script>location.replace('${TO}' + location.search + location.hash)</script>
    <noscript><meta http-equiv="refresh" content="0; url=${TO}" /></noscript>
  </head>
  <body><a href="${TO}">weaselforge</a></body>
</html>
`;

/** Where the dev server sends `url`, asked for on `host`: forge's own port there, or `undefined` for any other path. */
export function forgeRedirect(url: string, host: string | undefined): string | undefined {
  const { pathname, search } = new URL(url, 'http://site');
  if (pathname !== FROM && pathname !== `${FROM}/`) return undefined;
  const { hostname } = new URL(`http://${host ?? 'localhost'}`);
  return `http://${hostname}:${ports.forge}/${search}`;
}

/** Sends the site's `/weasel/forge` to forge, in the built site and on the dev server. */
export function siteRedirects(): Plugin {
  return {
    name: 'site-redirects',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const to = forgeRedirect(req.originalUrl ?? req.url ?? '/', req.headers.host);
        if (to === undefined) return next();
        res.statusCode = 302;
        res.setHeader('location', to);
        res.end();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'forge/index.html', source: REDIRECT_HTML });
    },
  };
}
