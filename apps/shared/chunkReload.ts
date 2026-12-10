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

/** How long after one reload for a missing chunk another is refused. */
export const RELOAD_WINDOW_MS = 30_000;

/**
 * Whether a missing chunk should reload the page. A tab opened before a deploy asks for chunk names that no longer
 * exist, and one reload fetches the current ones; a chunk still missing after that shows its error instead of looping.
 * Each `app` keeps its own last reload, so one app's reload refuses none in another the tab moves to.
 */
export function reloadOnce(store: ReloadStore | undefined, now: number, app: string = APP): boolean {
  if (!store) return false;
  const key = `${KEY}:${app}`;
  try {
    const last = Number(store.getItem(key));
    if (last > 0 && last <= now && now - last < RELOAD_WINDOW_MS) return false;
    store.setItem(key, String(now));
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
