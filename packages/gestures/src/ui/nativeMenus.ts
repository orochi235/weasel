// Which press a native `contextmenu` belongs to: a touch or pen hold, or a secondary press still held or just released.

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

/** The presses a surface holds, as {@link nativeMenus} tracks them to tell which one a native `contextmenu` is for. */
export interface NativeMenus {
  /** Pointer `pointerId` pressed at its client point; `secondary` when with the secondary button. */
  pressed(press: ClientPoint & { pointerId: number }, secondary: boolean): void;
  /** The press of `pointerId` ended: released by `up`, or, with no `up`, canceled. A menu can follow a `pointerup`, or
   *  a `pointermove` that reports the secondary button changing, as a release with another button still held does. Any
   *  other move only shows that a release was missed, which leaves no menu to come, as a cancel does. */
  ended(pointerId: number, up?: PointerEvent): void;
  /** A fresh press of `pointerId` began, taken or not: a menu of that pointer is now the new press's. */
  forget(pointerId: number): void;
  /** The held pointers `e` could stand for, in press order. */
  heldFor(e: MouseEvent): number[];
  /** Whether `e` is a secondary press's. A released press answers for one menu. */
  take(e: MouseEvent): boolean;
}

/** Whether `up`, the event a secondary press ended on, is a release the browser may raise a menu for. */
const raisesMenu = (up: PointerEvent): boolean => up.type === 'pointerup' || (up.type === 'pointermove' && up.button === 2);

/**
 * Which held press, or secondary press just released, a native `contextmenu` belongs to. A secondary press raises one
 * while it is held on macOS and Linux, just after its release on Windows; either is that press's, which has already
 * opened its menu or dragged instead. `latest` holds each held pointer's last sample; `tapPx` is how far from a press a
 * menu that names no pointer may open and still be its.
 */
export function nativeMenus(latest: ReadonlyMap<number, ClientPoint>, tapPx: () => number): NativeMenus {
  const held = new Map<number, { origin: ClientPoint; secondary: boolean }>();
  /** Each pointer's secondary release still waiting for its menu, oldest first. */
  const released = new Map<number, { at: ClientPoint; time: number }>();
  const expire = (now: number): void => {
    for (const [id, { time }] of released) if (now - time >= MENU_AFTER_RELEASE_MS) released.delete(id);
  };
  const heldFor = (e: MouseEvent) =>
    [...held].filter(([id, { origin }]) => menuIsOf(e, id, [origin, latest.get(id)], tapPx()));
  return {
    pressed({ pointerId, clientX, clientY }, secondary) {
      held.set(pointerId, { origin: { clientX, clientY }, secondary });
      if (secondary) released.delete(pointerId);
    },
    ended(pointerId, up) {
      const secondary = held.get(pointerId)?.secondary;
      held.delete(pointerId);
      if (!secondary || !up || !raisesMenu(up)) return;
      expire(up.timeStamp);
      released.delete(pointerId);
      released.set(pointerId, { at: { clientX: up.clientX, clientY: up.clientY }, time: up.timeStamp });
    },
    forget(pointerId) {
      released.delete(pointerId);
    },
    heldFor: (e) => heldFor(e).map(([id]) => id),
    take(e) {
      if (heldFor(e).some(([, { secondary }]) => secondary)) return true;
      expire(e.timeStamp);
      const owner = [...released].find(([id, { at }]) => menuIsOf(e, id, [at], tapPx()));
      return owner !== undefined && released.delete(owner[0]);
    },
  };
}
