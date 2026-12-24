import { watchResize } from '@weasel-js/react';
import { useCallback, useLayoutEffect, useState } from 'react';

/** The least each pane may be laid out at. */
export interface SplitFloors {
  sidebar: number;
  content: number;
}

/**
 * The floors a strip `zone` pixels wide can hold. A zone too narrow for both gives way: the sidebar's floor shrinks
 * first, down to nothing, and only then the content's. `zone` is null before anything has measured it.
 */
export function splitFloors(
  zone: number | null,
  hasSidebar: boolean,
  sidebar: number,
  content: number,
): SplitFloors {
  if (zone === null) return { sidebar, content };
  const held = hasSidebar ? Math.max(0, Math.min(sidebar, zone - content)) : 0;
  return { sidebar: hasSidebar ? held : sidebar, content: Math.min(content, zone - held) };
}

const sumPx = (lengths: readonly string[]): number =>
  lengths.reduce((sum, v) => sum + (Number.parseFloat(v) || 0), 0);

function paddingOf(el: Element): number {
  const s = getComputedStyle(el);
  return sumPx([s.paddingLeft, s.paddingRight]);
}

/** `el`'s horizontal padding and border, which its own content box leaves out. */
function insetOf(el: Element | null): number {
  if (!el) return 0;
  const s = getComputedStyle(el);
  return paddingOf(el) + sumPx([s.borderLeftWidth, s.borderRightWidth]);
}

/** `el`'s content box width, as a `ResizeObserver` entry's `contentRect` gives it, or null where it has no box yet:
 *  a zero read here can be an element nothing has laid out, while one an observer reports is a measurement. */
const contentWidth = (el: Element): number | null =>
  el.clientWidth > 0 ? Math.max(0, el.clientWidth - paddingOf(el)) : null;

/** The content width `entries` report, or null where the element has no box (`display: none` or `contents`): that
 *  reports zero too, and says nothing about the room a collapsed box has. */
function reportedWidth(entries: readonly ResizeObserverEntry[]): number | null | undefined {
  const entry = entries[0];
  if (!entry) return undefined;
  const { width } = entry.contentRect;
  return width > 0 || entry.target.getClientRects().length > 0 ? width : null;
}

/** The zone's content width, capped by what the element it fills leaves it, where either is known. */
function allottedWidth(
  zone: number | null,
  parent: number | null,
  zoneInset: number,
): number | null {
  if (parent === null) return zone;
  const room = Math.max(0, parent - zoneInset);
  return zone === null ? room : Math.min(zone, room);
}

/**
 * The width of the strip whose boxless wrapper the returned ref attaches to: `fixed` when the caller supplies an
 * extent, else the zone's own content box, which a sibling beside it or the zone's padding narrows below the element
 * it fills. Null until it has been measured. Read as the wrapper attaches, ahead of the strip's own first layout, so
 * the floors hold from the first painted frame. The zone grows past what it fills to hold panes that overflow, so
 * what that element leaves it, less the zone's own padding and border, caps the zone's measure.
 */
export function useZoneWidth(
  fixed: number | undefined,
): [width: number | null, frameRef: (el: HTMLElement | null) => void] {
  const [zoneWidth, setZoneWidth] = useState<number | null>(null);
  const [parentWidth, setParentWidth] = useState<number | null>(null);
  const [zoneInset, setZoneInset] = useState(0);
  const [els, setEls] = useState<{ parent: Element; zone: Element | null } | null>(null);
  const frameRef = useCallback((el: HTMLElement | null) => {
    const parent = el?.parentElement ?? null;
    const zone = el?.querySelector(':scope > [data-node-container]') ?? null;
    setEls(parent ? { parent, zone } : null);
    if (parent) setParentWidth(contentWidth(parent));
    setZoneInset(insetOf(zone));
    if (zone) setZoneWidth(contentWidth(zone));
  }, []);
  useLayoutEffect(() => {
    if (fixed !== undefined || !els) return;
    const { parent, zone } = els;
    const offParent = watchResize(parent, (entries) => {
      const width = reportedWidth(entries);
      if (width !== undefined) setParentWidth(width);
    });
    const offZone = watchResize(zone, (entries) => {
      const width = reportedWidth(entries);
      if (width !== undefined) setZoneWidth(width);
      setZoneInset(insetOf(zone));
    });
    // The zone's padding can change with its content box held open by overflowing panes, which only this hears.
    const offInset = watchResize(zone, () => setZoneInset(insetOf(zone)), { box: 'border-box' });
    return () => {
      offParent();
      offZone();
      offInset();
    };
  }, [els, fixed]);
  return [fixed ?? allottedWidth(zoneWidth, parentWidth, zoneInset), frameRef];
}
