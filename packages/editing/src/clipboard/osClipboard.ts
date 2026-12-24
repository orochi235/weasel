import { dwarn } from '@weasel-js/core';
import { WEASEL_CLIPBOARD_MIME, buildWeaselClipboardText } from './wireFormat';

/** MIME type to payload, as `produceFlavors` returns it. */
export type ClipboardFlavors = Record<string, string | Promise<string>>;

type Flavor = [wire: string, text: string | Promise<string>];

/** The kit's flavors for a copy: its own MIME, and `text/plain` carrying the same JSON. */
export function defaultFlavors(items: readonly unknown[], replacer?: (key: string, value: unknown) => unknown): ClipboardFlavors {
  const text = buildWeaselClipboardText(items as unknown[], replacer);
  return { [WEASEL_CLIPBOARD_MIME]: text, 'text/plain': text };
}

/** MIME types the async Clipboard API accepts unprefixed. Every other type
 *  (including our own custom MIME, and app-supplied flavors like
 *  `image/svg+xml`) must carry Chromium's `web ` prefix or `ClipboardItem`'s
 *  constructor throws. */
const WELL_KNOWN_CLIPBOARD_MIMES = new Set(['text/plain', 'text/html', 'image/png']);

/** `mime` as `ClipboardItem` takes it; a MIME already spelled with the `web ` prefix is that. */
const wireMime = (mime: string) => (WELL_KNOWN_CLIPBOARD_MIMES.has(mime) || mime.startsWith('web ') ? mime : `web ${mime}`);

/** Counts the copies written, page-wide as the OS clipboard is, so an older copy can tell a newer one has started. */
let latestWrite = 0;

/** Degradation ladder: full map (every non-well-known MIME web-prefixed) →
 *  the same minus any promised flavor that rejected → well-known-only → give
 *  up with a dwarn. Chromium writes nothing when one flavor rejects, so a
 *  rejection costs only that flavor, never the clipboard's previous content
 *  half-overwritten. A copy stops, unreported, once a newer one starts: its
 *  pending flavors reject and it retries nothing. */
export async function writeOsClipboard(flavors: ClipboardFlavors): Promise<void> {
  // Keyed by wire MIME, since a type given in both spellings is one clipboard type; the later entry wins.
  const byWire = new Map(Object.entries(flavors).map(([mime, text]): Flavor => [wireMime(mime), text]));
  const entries: Flavor[] = [...byWire];
  if (entries.length === 0) return;
  const write = ++latestWrite;
  const superseded = () => write !== latestWrite;
  const rejected = new Set<Flavor[1]>();
  for (const text of Object.values(flavors)) {
    if (typeof text !== 'string') text.catch(() => { rejected.add(text); });
  }
  const cb = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
  if (!cb?.write || typeof ClipboardItem === 'undefined') return;
  const toItem = (fs: Flavor[]) => new ClipboardItem(Object.fromEntries(
    fs.map(([wire, text]) => {
      const blob = (t: string) => new Blob([t], { type: wire });
      if (typeof text === 'string') return [wire, blob(text)];
      const promised = text.then((t) => {
        if (superseded()) throw new Error('a newer copy replaced this one');
        return blob(t);
      });
      // Chromium leaves a ClipboardItem's rejected promise unhandled.
      promised.catch(() => {});
      return [wire, promised];
    }),
  ));
  // Writes `fs`, dropping flavors whose promise rejected and retrying the
  // rest. Returns the last error, or null once a write lands or a newer copy
  // has started.
  const writeLive = async (fs: Flavor[]): Promise<unknown> => {
    let live = fs;
    while (!superseded()) {
      try {
        await cb.write([toItem(live)]);
        return null;
      } catch (err) {
        if (superseded()) return null;
        const next = live.filter(([, text]) => !rejected.has(text));
        if (next.length === live.length || next.length === 0) return err;
        live = next;
      }
    }
    return null;
  };
  if (await writeLive(entries) === null) return;
  const standard = entries.filter(([wire, text]) => WELL_KNOWN_CLIPBOARD_MIMES.has(wire) && !rejected.has(text));
  if (standard.length === 0) { dwarn('clipboard', 'OS write failed; no standard flavors to fall back to'); return; }
  const err = await writeLive(standard);
  if (err !== null) dwarn('clipboard', `OS clipboard write failed twice — copy stays in-memory only: ${String(err)}`);
}
