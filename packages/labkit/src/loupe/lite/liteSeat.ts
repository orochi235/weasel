import { type FixedSeat, fixedSeat, nearestPortalHost } from '@weasel-js/gestures';

/** The theme and mode a lens seated outside its themed host carries, so it keeps that theme. */
export interface LiteTheme {
  theme: string | null;
  mode: string | null;
}

/** Whether `el` clips what it holds: paint containment, or overflow other than visible on either axis. */
function clips(el: Element): boolean {
  const cs = (el.ownerDocument.defaultView ?? window).getComputedStyle(el);
  const overflow = (v: string | undefined) => v !== undefined && v !== '' && v !== 'visible';
  return (
    /paint|strict|content/.test(cs.contain ?? '') ||
    overflow(cs.overflowX) ||
    overflow(cs.overflowY)
  );
}

/** The nearest portal host around `host` that does not clip, or null when only the body is left. */
function unclippedHostOf(host: Element): HTMLElement | null {
  for (let at = nearestPortalHost(host); at; at = nearestPortalHost(at.parentElement))
    if (!clips(at)) return at;
  return null;
}

/**
 * Where a lite lens over `host` outside a lab is seated: `fixedSeat`'s, on the nearest portal host that does not clip,
 * walking out to the body, so a lens placed past a clipping host's edge is not cut off. Seated past the host's own
 * themed ancestor, it carries that ancestor's theme and mode.
 */
export function liteSeatOf(host: HTMLElement): FixedSeat & { theme: LiteTheme | null } {
  const inner = nearestPortalHost(host);
  const outer = unclippedHostOf(host);
  if (outer === inner) return { ...fixedSeat(host), theme: null };
  const seat = fixedSeat(outer ?? host.ownerDocument.body);
  const theme = host.closest('[data-wzl-theme]')?.getAttribute('data-wzl-theme') ?? null;
  const mode = host.closest('[data-wzl-mode]')?.getAttribute('data-wzl-mode') ?? null;
  return { ...seat, theme: theme || mode ? { theme, mode } : null };
}
