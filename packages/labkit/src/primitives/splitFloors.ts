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

/** `el`'s horizontal padding and border, which its own content box leaves out. */
function insetOf(el: Element | null): number {
  if (!el) return 0;
  const s = getComputedStyle(el);
  return [s.paddingLeft, s.paddingRight, s.borderLeftWidth, s.borderRightWidth].reduce(
    (sum, v) => sum + (Number.parseFloat(v) || 0),
    0,
  );
}

/** `el`'s content box width, as a `ResizeObserver` entry's `contentRect` gives it. */
const contentWidth = (el: Element): number => Math.max(0, el.clientWidth - insetOf(el));

/** Nothing laid out yet reads as no width: the observer reports it. */
const laidOut = (width: number): number | null => (width > 0 ? width : null);

/** The zone's content width, capped by what the element it fills leaves it, where either is known. */
function allottedWidth(zone: number | null, room: number | null): number | null {
  if (zone === null) return room;
  return room === null ? zone : Math.max(0, Math.min(zone, room));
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
  const [room, setRoom] = useState<number | null>(null);
  const [els, setEls] = useState<{ parent: Element; zone: Element | null } | null>(null);
  const frameRef = useCallback((el: HTMLElement | null) => {
    const parent = el?.parentElement ?? null;
    const zone = el?.querySelector(':scope > [data-node-container]') ?? null;
    setEls(parent ? { parent, zone } : null);
    if (parent) setRoom(laidOut(contentWidth(parent) - insetOf(zone)));
    if (zone) setZoneWidth(laidOut(contentWidth(zone)));
  }, []);
  useLayoutEffect(() => {
    if (fixed !== undefined || !els) return;
    const { parent, zone } = els;
    const offParent = watchResize(parent, (entries) => {
      const width = entries[0]?.contentRect.width;
      if (width !== undefined) setRoom(laidOut(width - insetOf(zone)));
    });
    const offZone = watchResize(zone, (entries) => {
      const width = entries[0]?.contentRect.width;
      if (width !== undefined) setZoneWidth(laidOut(width));
    });
    return () => {
      offParent();
      offZone();
    };
  }, [els, fixed]);
  return [fixed ?? allottedWidth(zoneWidth, room), frameRef];
}
