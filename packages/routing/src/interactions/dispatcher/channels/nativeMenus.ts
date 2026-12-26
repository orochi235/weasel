/** Which press a native `contextmenu` belongs to: a touch or pen hold, or a secondary press the pointer channel took. */

/**
 * The pointer a native `contextmenu` names: its `pointerId` where the browser
 * sends it as a `PointerEvent`, `null` where that names no pointer (the
 * keyboard's menu key), and `undefined` where the browser does not say.
 */
export function menuPointerOf(e: MouseEvent): number | null | undefined {
  const { pointerId, pointerType } = e as Partial<PointerEvent>;
  if (typeof pointerId !== 'number' || typeof pointerType !== 'string') return undefined;
  return pointerType === '' || pointerId < 0 ? null : pointerId;
}

/** A point in client pixels, as an event or a sample carries it. */
export interface ClientPoint { clientX: number; clientY: number }

/** Whether `e` is the menu of the press `pointerId` made: by the pointer it names, or, from a browser that does not
 *  say, by opening within `tapPx` of one of `points`. */
export function menuIsOf(e: MouseEvent, pointerId: number, points: readonly (ClientPoint | undefined)[], tapPx: number): boolean {
  const named = menuPointerOf(e);
  if (named !== undefined) return named === pointerId;
  return points.some((at) => at !== undefined
    && Math.abs(at.clientX - e.clientX) <= tapPx && Math.abs(at.clientY - e.clientY) <= tapPx);
}

/** How long after a release what the browser raises for it can still arrive: a secondary press's menu, a tap's click. */
export const MENU_AFTER_RELEASE_MS = 500;

/**
 * Which held press, or secondary press just released, a native `contextmenu` belongs to. A secondary press raises one
 * while it is held on macOS and Linux, just after its release on Windows; either is that press's, which has already
 * opened its menu or dragged instead. `latest` holds each held pointer's last sample.
 */
export function nativeMenus(latest: ReadonlyMap<number, ClientPoint>, tapPx: () => number) {
  const held = new Map<number, { origin: ClientPoint; secondary: boolean }>();
  let released: { pointerId: number; at: ClientPoint; time: number } | null = null;
  const heldFor = (e: MouseEvent) =>
    [...held].filter(([id, { origin }]) => menuIsOf(e, id, [origin, latest.get(id)], tapPx()));
  return {
    pressed({ pointerId, clientX, clientY }: ClientPoint & { pointerId: number }, secondary: boolean): void {
      held.set(pointerId, { origin: { clientX, clientY }, secondary });
      if (secondary) released = null;
    },
    ended(pointerId: number, up?: PointerEvent): void {
      const secondary = held.get(pointerId)?.secondary;
      held.delete(pointerId);
      if (secondary && up) released = { pointerId, at: { clientX: up.clientX, clientY: up.clientY }, time: up.timeStamp };
    },
    /** A fresh press of `pointerId` began, taken or not: a menu of that pointer is now the new press's. */
    forget(pointerId: number): void {
      if (released?.pointerId === pointerId) released = null;
    },
    /** The held pointers `e` could stand for, in press order. */
    heldFor: (e: MouseEvent): number[] => heldFor(e).map(([id]) => id),
    /** Whether `e` is a secondary press's. A released press answers for one menu. */
    take(e: MouseEvent): boolean {
      if (heldFor(e).some(([, { secondary }]) => secondary)) return true;
      const r = released;
      if (r === null || e.timeStamp - r.time >= MENU_AFTER_RELEASE_MS || !menuIsOf(e, r.pointerId, [r.at], tapPx())) return false;
      released = null;
      return true;
    },
  };
}
