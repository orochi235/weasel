import { decodeUrlHash, encodeUrlHash } from './urlHash';

/** Records by key, each still the JSON text it is stored as. */
export type Records = ReadonlyMap<string, string>;

/** The fragment that holds `records`, as `location.hash` gives it. */
export function fragmentOf(records: Records): string {
  return records.size === 0 ? '' : `#${encodeUrlHash(JSON.stringify(Object.fromEntries(records)))}`;
}

/** The fragment's records; empty with no fragment, and null for one that is not a map whose every value is a string,
 *  since anyone can write a fragment (an anchor, another feature's JSON). */
export function parseFragment(fragment: string): Records | null {
  const map = new Map<string, string>();
  const hash = fragment.replace(/^#/, '');
  if (!hash) return map;
  const raw = decodeUrlHash(hash);
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value !== 'string') return null;
    map.set(key, value);
  }
  return map;
}

/** Put `fragment` in the page's URL. Throws where the browser does not take it. */
export function writeFragment(fragment: string): void {
  // An absolute URL: a relative one resolves against a `<base>` element, which can name another path or origin.
  const url = new URL(window.location.href);
  url.hash = fragment;
  window.history.replaceState(window.history.state, '', url.href);
  // A browser past its rate limit for history changes ignores one without throwing: the write did not land.
  if (window.location.href !== url.href) throw new Error('[storage] the browser did not take the URL fragment write');
}
