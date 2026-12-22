/** A dynamic import whose chunk failed to load, in the words Chromium, Firefox, WebKit and Vite's preload helper use. */
const CHUNK_LOAD_ERRORS = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
];

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return CHUNK_LOAD_ERRORS.some((pattern) => pattern.test(message));
}

export interface ReloadStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY = 'weasel-demos:chunk-reload';
const ARMED = Symbol.for(KEY);
/** The app this module was built into, by its base path: the apps share an origin, and a tab moves between them. */
const APP = import.meta.env.BASE_URL;

declare const __WEASEL_BUILD_DATE__: string | undefined;
const BUILD = typeof __WEASEL_BUILD_DATE__ === 'string' ? __WEASEL_BUILD_DATE__ : '';

interface ReloadRecord {
  build: string;
  at: number;
}

function readRecord(raw: string | null): ReloadRecord | undefined {
  if (raw === null) return undefined;
  try {
    const record: Partial<ReloadRecord> | null = JSON.parse(raw);
    if (typeof record?.build === 'string' && typeof record.at === 'number' && Number.isFinite(record.at)) {
      return { build: record.build, at: record.at };
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Allow stale documents to reload once per app and build. Keep the first reload time so sibling documents
 * already open can recover independently and documents loaded after a retry surface any remaining error.
 */
export function reloadOnce(
  store: ReloadStore | undefined,
  now: number,
  loadedAt: number = performance.timeOrigin,
  app: string = APP,
  build: string = BUILD,
): boolean {
  if (!store) return false;
  const key = `${KEY}:${app}`;
  try {
    const last = readRecord(store.getItem(key));
    const at = last?.build === build && last.at <= now ? last.at : now;
    if (last?.build === build && last.at <= now && loadedAt >= at) return false;
    if (last?.build !== build || last.at !== at) store.setItem(key, JSON.stringify({ build, at }));
    return true;
  } catch {
    return false;
  }
}

/** The tab's session storage; undefined where storage is refused. */
export function sessionStore(): ReloadStore | undefined {
  try {
    return window.sessionStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Reloads the page once when a chunk it preloads no longer exists, as in a tab opened before a deploy; a chunk still
 * missing after that reload is left to reject into whatever catches it. Listens once per window, so an entry module
 * that HMR re-evaluates can call it every time it runs.
 */
export function reloadOnStaleChunks(): void {
  const armed = window as Window & { [ARMED]?: true };
  if (armed[ARMED]) return;
  armed[ARMED] = true;
  // Vite reports any rejected lazy import here, a module that loaded and threw included; only a missing chunk reloads.
  window.addEventListener('vite:preloadError', (event) => {
    if (!isChunkLoadError(event.payload)) return;
    if (!reloadOnce(sessionStore(), Date.now())) return;
    event.preventDefault();
    window.location.reload();
  });
}
