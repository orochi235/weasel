import { ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

/**
 * Sends the modules a worker imports as `no-store`, so two workers starting at once never share a cache entry.
 *
 * Two requests for one cacheable URL share its entry while the first is still filling it. When Chromium cannot
 * finish writing the entry, as when memory pressure has shrunk its in-memory cache, it completes the first request
 * and fails the other with `net::ERR_CACHE_WRITE_FAILURE`: that worker raises a bare `error` and never runs. A page's
 * imports keep the caching vitest gives them, and a worker still reads what its page has cached.
 */
export function uncacheWorkerModules(): Plugin {
  return {
    name: 'weasel:uncache-worker-modules',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // Chromium sends this for a module worker's script and everything it imports statically.
        if (req.headers['sec-fetch-dest'] !== 'worker') return next();
        const end = res.end.bind(res) as (...args: unknown[]) => ServerResponse;
        res.end = ((...args: unknown[]) => {
          // vitest replaces `res.setHeader` with one that ignores a second Cache-Control, so this goes around it.
          if (res.statusCode === 200 && !res.headersSent) ServerResponse.prototype.setHeader.call(res, 'Cache-Control', 'no-store');
          return end(...args);
        }) as typeof res.end;
        next();
      });
    },
  };
}
