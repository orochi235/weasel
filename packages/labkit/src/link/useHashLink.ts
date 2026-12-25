import { useLatest } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { type RefObject, useEffect, useRef } from 'react';
import { type LinkRead, type LinkSpec, packLink, unpackLink } from './link';

/** The state the page's URL hash holds, read by `spec`; `null` with no hash, or off the browser.
 *  For the initial state of what {@link useHashLink} keeps in the hash. */
export function hashLink<T>(spec: LinkSpec<T>): LinkRead<T> | null {
  if (typeof location === 'undefined') return null;
  return unpackLink(location.hash, spec);
}

/** Options for {@link useHashLink}. */
export interface HashLinkOptions<T> {
  /** What a hash the lab cannot read, or one cleared by hand, puts the state back to. Without it,
   *  the state stays as it is. */
  fallback?: T;
  /** Called with each read of the hash that left something out or was refused. */
  onReport?: (read: LinkRead<T>) => void;
  /** How long the hash waits after the last change before it is written, in ms. Default 250. */
  delay?: number;
}

/** Where a write was made for. */
interface Place {
  pathname: string;
  search: string;
  hash: string;
}

interface Pending {
  text: string;
  stop: () => void;
  at: Place;
}

function here(): Place {
  return { pathname: location.pathname, search: location.search, hash: location.hash };
}

function cancel(pending: RefObject<Pending | null>): void {
  pending.current?.stop();
  pending.current = null;
}

/**
 * Writes the waiting link, if the URL is still the one it was made for. A fragment someone else wrote wins, and
 * hashchange will read it; another path is another page. Another query is the page updating its own on the timer,
 * but may be a navigation when the lab is leaving (`leaving`), so the write is dropped then.
 */
function flush(
  pending: RefObject<Pending | null>,
  synced: RefObject<string | null>,
  leaving: boolean,
): void {
  const write = pending.current;
  if (!write) return;
  cancel(pending);
  const now = here();
  if (now.hash !== write.at.hash || now.pathname !== write.at.pathname) return;
  if (leaving && now.search !== write.at.search) return;
  synced.current = write.text;
  history.replaceState(history.state, '', `#${write.text}`);
}

/**
 * Keeps the page's URL hash a link to `value`, so the address bar can be shared or bookmarked.
 * The state stays where the lab keeps it, beside its undo: the hook only mirrors it.
 *
 * - **Writes** `value` with `history.replaceState`, `delay` ms after it last changed, so a drag
 *   is one write and the back button gains no entries. A write never calls `apply`, so undo and
 *   redo move the hash without making steps of their own.
 * - **Reads** the hash at mount and on every `hashchange` (a pasted link, an edit by hand),
 *   and hands what it holds to `apply`, which should write it the way any edit is written, so
 *   one undo takes it back. A value that already matches is not handed over. Start the state
 *   from {@link hashLink} and the mount read finds nothing to do.
 * - **Never throws** on a hash it cannot use: it reports it to `onReport`, puts the state to
 *   `fallback` when one is given, and leaves the hash as it is until the state next changes, so
 *   a link from a newer version survives being opened in an older one.
 *
 * A new `spec.version` rewrites the hash at that version, or reads a link the old one refused.
 *
 * The hook owns the whole fragment; an empty one at mount is written with the state. A waiting write is
 * dropped when the URL it was made for has gone: another fragment, another path, or, as the lab unmounts
 * or the page hides, another query.
 */
export function useHashLink<T>(
  value: T,
  apply: (value: T) => void,
  spec: LinkSpec<T>,
  options: HashLinkOptions<T> = {},
): void {
  const latest = useLatest({ value, apply, spec, options });
  // The packed state the hash already stands for; a change to anything else is written.
  const synced = useRef<string | null>(null);
  const pending = useRef<Pending | null>(null);
  // Whether the mount read found a hash, which the state the lab mounted with must not overwrite.
  const kept = useRef(false);
  // The hash last read and refused, left in place until the state next changes.
  const refused = useRef<string | null>(null);
  // The spec version the address bar was last written or read for. Labs pass `spec` inline, so its
  // version, which LinkSpec raises with every change of shape, stands for it.
  const version = spec.version;
  const seenVersion = useRef(version);

  useEffect(() => {
    const take = (mount: boolean): void => {
      const { value: current, apply: write, spec: format, options: opts } = latest.current;
      // A write still waiting loses to the hash someone else just wrote.
      cancel(pending);
      const read = unpackLink(location.hash, format);
      refused.current = read && !read.ok ? location.hash : null;
      if (mount) kept.current = read !== null;
      if (mount && read === null) {
        synced.current = null;
        return;
      }
      if (read && (!read.ok || read.dropped.length > 0)) opts.onReport?.(read);
      // A read value is a value even when it is `undefined`; only a missing fallback is absence.
      const next = read?.ok
        ? { value: read.value }
        : opts.fallback !== undefined
          ? { value: opts.fallback }
          : null;
      const text = packLink(next ? next.value : current, format);
      synced.current = text;
      if (next && text !== packLink(current, format)) write(next.value);
    };
    take(true);
    const onChange = (): void => take(false);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [latest]);

  useEffect(() => {
    cancel(pending);
    if (kept.current) {
      kept.current = false;
      return;
    }
    const { spec: format, apply: write } = latest.current;
    if (version !== seenVersion.current) {
      seenVersion.current = version;
      // A link the old spec refused may be one the new spec reads: apply it rather than write over it.
      if (refused.current !== null && location.hash === refused.current) {
        const read = unpackLink(location.hash, format);
        if (!read?.ok) return;
        refused.current = null;
        synced.current = packLink(read.value, format);
        if (synced.current !== packLink(value, format)) write(read.value);
        return;
      }
    }
    // A waiting write was canceled above, and is packed again here at the current version.
    const text = packLink(value, format);
    if (text === synced.current) return;
    const stop = after(latest.current.options.delay ?? 250, () => flush(pending, synced, false));
    pending.current = { text, stop, at: here() };
  }, [value, version, latest]);

  useEffect(() => {
    const onHide = (): void => flush(pending, synced, true);
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      flush(pending, synced, true);
    };
  }, []);
}
