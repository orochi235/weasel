/** Which external content a `drop` or `paste` spec's MIME globs let through. */

/** MIME-glob match, on the essence of each side (case-insensitive, parameters
 *  dropped), since an arriving item's parameters are dropped before matching:
 *  `'image/*'` prefix-matches the major type; anything else is an exact match,
 *  so `text/plain;charset=utf-8` and `text/plain` match each other; bare `'*'`
 *  or `'*\/*'` matches all. */
export function mimeMatchesGlob(mime: string, glob: string): boolean {
  if (isCatchAllGlob(glob)) return true;
  const m = mimeEssence(mime);
  const g = mimeEssence(glob);
  if (g.endsWith('/*')) return m.startsWith(g.slice(0, -1));
  return m === g;
}

/** Whether MIME glob `glob` lets every type through: bare `'*'` or `'*\/*'`. */
export function isCatchAllGlob(glob: string): boolean {
  const g = mimeEssence(glob);
  return g === '*' || g === '*/*';
}

/** `mime` lowercased, without its parameters: `Text/CSV; charset=utf-8` is `text/csv`. */
export function mimeEssence(mime: string): string {
  return mime.split(';', 1)[0]!.trim().toLowerCase();
}

/** The MIME of an item whose type is not known yet: a file hovering in an OS
 *  drag, which some browsers do not name until it is dropped. */
export const UNKNOWN_MIME = '*/*';

/** True if ANY item's MIME matches ANY of the `types` globs.
 *  `types: []` (empty) ≡ omitted = match any. An item of
 *  {@link UNKNOWN_MIME} passes every glob. */
export function matchIngestTypes(
  items: readonly { mime: string }[],
  types: string[] | undefined,
): boolean {
  if (!types || types.length === 0) return true;
  return items.some((it) => it.mime === UNKNOWN_MIME || types.some((g) => mimeMatchesGlob(it.mime, g)));
}

/** Whether one item's MIME can pass both glob lists, as it must for a carry, which brings a single item, to fire two
 *  specs. Two globs meet where either matches the other read as a MIME (`image/*` meets `image/png`). An empty or omitted
 *  list meets any. */
export function ingestTypesMeet(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  if (!a || a.length === 0 || !b || b.length === 0) return true;
  return a.some((g) => b.some((h) => mimeMatchesGlob(g, h) || mimeMatchesGlob(h, g)));
}
