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

/**
 * The held pointer a native `contextmenu` stands for: the one it names, or,
 * from a browser that names none, one held within `tapPx` of where it opened.
 * `null` when it is none of theirs.
 */
export function menuHeldPointer(
  e: MouseEvent, held: ReadonlyMap<number, { clientX: number; clientY: number }>, tapPx: number,
): number | null {
  const named = menuPointerOf(e);
  if (named !== undefined) return named !== null && held.has(named) ? named : null;
  for (const [id, at] of held) {
    if (Math.abs(at.clientX - e.clientX) <= tapPx && Math.abs(at.clientY - e.clientY) <= tapPx) return id;
  }
  return null;
}

/** How long after a release what the browser raises for it can still arrive: a secondary press's menu, a tap's click. */
export const MENU_AFTER_RELEASE_MS = 500;

/**
 * The native `contextmenu` each secondary press this channel took also raises:
 * while it is held on macOS and Linux, just after its release on Windows. Either
 * is that press's, which has already opened its menu or dragged instead.
 */
export function nativeMenus() {
  const held = new Set<number>();
  let released: { pointerId: number; x: number; y: number; at: number } | null = null;
  return {
    pressed(pointerId: number): void { held.add(pointerId); released = null; },
    ended(pointerId: number, up?: PointerEvent): void {
      if (held.delete(pointerId) && up) released = { pointerId, x: up.clientX, y: up.clientY, at: up.timeStamp };
    },
    take(e: MouseEvent): boolean {
      const named = menuPointerOf(e);
      if (named === null) return false;
      if (named !== undefined ? held.has(named) : held.size > 0) return true;
      const r = released;
      if (r === null || (named !== undefined && named !== r.pointerId)) return false;
      released = null;
      return r.x === e.clientX && r.y === e.clientY && e.timeStamp - r.at < MENU_AFTER_RELEASE_MS;
    },
  };
}
