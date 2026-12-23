import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ViteDevServer } from 'vite';
import { type CaptureBrowser, captureAvailability, launchCaptureBrowser, QUEUE_FULL } from './browser.ts';
import { createCaptureCache } from './cache.ts';
import { CAPTURE_PAGES, CAPTURE_PATH, type CapturePayload, parsePayload } from './payload.ts';
import { messageOf } from '../../messageOf.ts';

/** The capture endpoint as the plugin drives it. */
export interface CaptureEndpoint {
  /** Drops every cached capture: a client module changed, so none of them shows the story as it is now. */
  revise(): void;
  /** Closes Chromium and drops the cache, for the server closing. */
  close(): Promise<void>;
}

const MAX_BODY = 16 * 1024 * 1024;
const CLOSING = 'the dev server is closing';

type Launched = CaptureBrowser | { unavailable: string };

/** Every render input of a capture, as the cache keys it: a payload's key order is the order its config and state
 *  render in, so it is kept; the origins a capture may load decide what it shows; and the page it renders on is what
 *  the story reads as its location. */
const keyOf = (payload: CapturePayload, allowed: readonly string[], page: string) =>
  createHash('sha1').update(JSON.stringify([payload, [...allowed].sort(), page])).digest('hex');

/**
 * A socket address as a URL's host: IPv6 bracketed, IPv4-mapped unwrapped. An address with a zone id, which no WHATWG
 * URL can hold, is the IPv6 loopback, since the capture's Chromium runs beside the server.
 */
export const urlHost = (address: string): string => {
  if (address.includes('%')) return '[::1]';
  const v4 = address.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '');
  return v4.includes(':') ? `[${v4}]` : v4;
};

/**
 * The origin the request arrived on, read from its socket. Never from its `Host` header, which the client writes:
 * the capture page is loaded from here, and a forged host would have Chromium screenshot someone else's page.
 */
const socketOrigin = (req: IncomingMessage, protocol: string) =>
  new URL(`${protocol}://${urlHost(req.socket.localAddress ?? '127.0.0.1')}:${req.socket.localPort}`).origin;

/** The request's own protocol, from its socket: under `middlewareMode` the host app's server may be TLS, which vite's
 *  `server.https` does not say. */
export const protocolOf = (req: IncomingMessage): 'http' | 'https' => ((req.socket as { encrypted?: boolean }).encrypted ? 'https' : 'http');

/** vite's client socket port under `server.middlewareMode` when nothing names one or hands it a server. */
const MIDDLEWARE_HMR_PORT = 24678;

/**
 * Where vite's client opens its HMR socket for a page at `page`, as `protocol//host`, following vite's client: the
 * configured protocol, host and client port, each falling back to the page's own, or in middleware mode to vite's
 * own port. Undefined when the socket is off.
 */
export function hmrSocketOf(
  page: URL,
  { hmr, ws, middlewareMode }: Partial<Pick<ViteDevServer['config']['server'], 'hmr' | 'ws' | 'middlewareMode'>>,
): string | undefined {
  if (hmr === false || ws === false) return undefined;
  const options = typeof ws === 'object' ? ws : typeof hmr === 'object' ? hmr : {};
  const protocol = options.protocol || (page.protocol === 'https:' ? 'wss' : 'ws');
  const fallback = middlewareMode && !options.server ? MIDDLEWARE_HMR_PORT : page.port;
  const port = options.clientPort || options.port || fallback;
  const socket = new URL(`${protocol}://${options.host || page.hostname}${port ? `:${port}` : ''}`);
  return `${socket.protocol}//${socket.host}`;
}

const defaultPort = (protocol: string): string => (protocol === 'https:' ? '443' : protocol === 'http:' ? '80' : '');

const LOOPBACK = new Set(['127.0.0.1', '[::1]']);

/** The hosts vite adds to `allowedHosts` for its host check: `server.host`, the HMR socket's host, `preview.host`, and
 *  `server.origin`'s hostname. */
const configuredHosts = ({ server, preview }: Pick<ViteDevServer['config'], 'server' | 'preview'>): string[] => {
  const socket = typeof server.ws === 'object' ? server.ws : typeof server.hmr === 'object' ? server.hmr : undefined;
  const hosts = [server.host, socket?.host, preview.host].filter((h): h is string => typeof h === 'string' && h !== '');
  if (server.origin) {
    try {
      hosts.push(new URL(server.origin).hostname);
    } catch {
      // vite skips an origin it cannot parse, too.
    }
  }
  return hosts.map((h) => h.toLowerCase());
};

/**
 * Whether `name` is a host name vite's host check lets name this server: `localhost` or a name under it, a host vite
 * adds from its config (`server.host`, the HMR host, `preview.host`, `server.origin`), an `allowedHosts` entry, or a
 * host vite printed. An IP address is left to the caller.
 */
function servedName(name: string, server: Pick<ViteDevServer, 'config' | 'resolvedUrls'>): boolean {
  if (name === 'localhost' || name.endsWith('.localhost')) return true;
  if (configuredHosts(server.config).includes(name)) return true;
  const { allowedHosts } = server.config.server;
  if (Array.isArray(allowedHosts) && allowedHosts.some((entry) => (entry.startsWith('.') ? name === entry.slice(1) || name.endsWith(entry) : name === entry))) return true;
  const printed = [...(server.resolvedUrls?.local ?? []), ...(server.resolvedUrls?.network ?? [])];
  return printed.some((u) => new URL(u).hostname === name);
}

/** Whether a browser's `Origin` names this server: the address the request came in on, `server.origin`, one of the
 *  URLs vite printed, an HTTPS request the browser identifies as same-origin, or a served name on the socket's protocol and port. */
export function ownOrigin(origin: string, req: IncomingMessage, protocol: string, server: Pick<ViteDevServer, 'config' | 'resolvedUrls'>): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.origin === socketOrigin(req, protocol)) return true;
  const printed = [...(server.resolvedUrls?.local ?? []), ...(server.resolvedUrls?.network ?? []), server.config.server.origin];
  if (printed.some((u) => u !== undefined && URL.canParse(u) && new URL(u).origin === url.origin)) return true;
  if (url.protocol === 'https:' && req.headers['sec-fetch-site'] === 'same-origin') return true;
  if (url.protocol !== `${protocol}:` || (url.port || defaultPort(url.protocol)) !== String(req.socket.localPort)) return false;
  return LOOPBACK.has(url.hostname) || servedName(url.hostname, server);
}

/**
 * Whether a request's `Host` could name this server, as vite's own host check asks before its middlewares answer: an
 * IP address or a name `servedName` takes. A name rebound to this machine fails it. Over HTTPS any host passes, as in
 * vite, since a rebound name cannot present this server's certificate.
 */
export function ownHost(req: IncomingMessage, protocol: string, server: Pick<ViteDevServer, 'config' | 'resolvedUrls'>): boolean {
  const host = req.headers.host;
  if (host === undefined || protocol === 'https' || server.config.server.allowedHosts === true) return true;
  let name: string;
  try {
    name = new URL(`http://${host}`).hostname;
  } catch {
    return false;
  }
  return name.startsWith('[') || /^\d+\.\d+\.\d+\.\d+$/.test(name) || servedName(name, server);
}

/** A request URL's path, without its query: what an endpoint matches its own path against. Never parsed as a URL,
 *  which reads a path starting `//` as a host. */
export const requestPath = (url: string | undefined): string => (url ?? '/').split('?')[0] ?? '/';

const json = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_BODY) return void chunks.push(chunk);
      // Stop reading rather than drain the rest; the 413 goes out before the socket closes.
      req.pause();
      req.removeAllListeners('data');
      resolve(null);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/**
 * Answers `<base>__forge/capture`: a GET says whether Pixels is available, and a POST of a `CapturePayload` answers
 * with a PNG of the story rendered from it, from the cache when the same payload was captured since the last
 * `revise()`. Chromium starts on the first POST that is not served from the cache. `allowOrigins` names what a
 * capture page may load besides this server, read at each capture.
 */
export function serveCapture(
  server: ViteDevServer,
  base: string,
  allowOrigins: () => readonly string[] = () => [],
): CaptureEndpoint {
  const cache = createCaptureCache();
  let launched: Promise<Launched> | null = null;
  /** Whether the last launch came back unavailable, which an install check cannot see. */
  let launchFailed = false;
  /** Bumped by `revise()`, so a capture that started before an edit is not cached after it. */
  let revision = 0;
  let closed = false;
  let shutdown: Promise<void> | undefined;

  const browser = (): Promise<Launched> => {
    if (closed) return Promise.resolve({ unavailable: CLOSING });
    if (!launched) {
      const launching = launchCaptureBrowser();
      launched = launching;
      // An unavailable answer is asked again next time: Playwright may have been installed since.
      void launching.then((result) => {
        launchFailed = 'unavailable' in result;
        if (launchFailed && launched === launching) launched = null;
      });
    }
    return launched;
  };

  const capture = async (req: IncomingMessage, res: ServerResponse) => {
    const protocol = protocolOf(req);
    const origin = req.headers.origin;
    if (origin !== undefined && !ownOrigin(origin, req, protocol, server)) {
      return json(res, 403, { error: 'a capture is only taken for this server’s own pages' });
    }
    const type = (req.headers['content-type'] ?? '').split(';')[0]?.trim().toLowerCase();
    if (type !== 'application/json') return json(res, 415, { error: 'a capture payload is sent as application/json' });
    const body = await readBody(req);
    if (body === null) {
      res.setHeader('Connection', 'close');
      json(res, 413, { error: 'capture payload is too large' });
      return void res.once('finish', () => req.destroy());
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      return json(res, 400, { error: 'capture payload is not JSON' });
    }
    const payload = parsePayload(parsed);
    if ('error' in payload) return json(res, 400, payload);

    const allowed = allowOrigins();
    const page = `${socketOrigin(req, protocol)}${base}${payload.isolate ? CAPTURE_PAGES.frame : CAPTURE_PAGES.shell}`;
    const key = keyOf(payload, allowed, page);
    let png = cache.get(key);
    if (!png) {
      const result = await browser();
      if ('unavailable' in result) return json(res, 503, { available: false, reason: result.unavailable });
      const at = revision;
      try {
        png = await result.capture(page, payload, allowed, hmrSocketOf(new URL(page), server.config.server));
      } catch (err) {
        const message = messageOf(err);
        if (message === QUEUE_FULL) {
          res.setHeader('Retry-After', '1');
          return json(res, 429, { error: QUEUE_FULL });
        }
        return json(res, 500, { error: message });
      }
      if (at === revision) cache.set(key, png);
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'image/png');
    res.end(png);
  };

  /** Answered without starting Chromium, so a launch failure surfaces on the first POST. After one, a launch is tried
   *  again here: a lens told captures are unavailable sends no POST, so nothing else would find it recovered. */
  const status = async (res: ServerResponse) => {
    const result = closed || launchFailed ? await browser() : await captureAvailability();
    json(res, 200, 'unavailable' in result ? { available: false, reason: result.unavailable } : { available: true });
  };

  server.middlewares.use((req, res, next) => {
    if (requestPath(req.url) !== `${base}${CAPTURE_PATH}`) return next();
    if (req.method === 'GET') return void status(res).catch(next);
    if (req.method === 'POST') return void capture(req, res).catch(next);
    next();
  });

  return {
    revise() {
      revision += 1;
      cache.clear();
    },
    close() {
      if (shutdown) return shutdown;
      closed = true;
      revision += 1;
      cache.clear();
      const closing = launched;
      launched = null;
      shutdown = Promise.resolve(closing).then(async (result) => {
        if (result && !('unavailable' in result)) await result.close();
      });
      return shutdown;
    },
  };
}
