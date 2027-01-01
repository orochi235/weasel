import { longPressEvents, type HeldPress, type LongPressStore } from '@weasel-js/gestures';
import type { PointerDispatchCore } from '../dispatchCore';
import type { LongPressOptions } from '../surface/longPressState';

/** Publishes the press being held, with whether holding it to the end would
 *  fire anything: the two dispatches a long-press makes, predicted without invoking.
 *  The press ends in the store it was published to, though the options have named another since. */
export function holdPublisher(core: PointerDispatchCore, longPress: () => LongPressOptions | undefined) {
  let published: LongPressStore | null = null;
  return (pending: HeldPress | null): void => {
    const store = longPress()?.state ?? null;
    if (published !== null && (!pending || published !== store)) published.set(null);
    published = pending ? store : null;
    if (!store || !pending) return;
    const { press } = pending;
    const local = core.toCanvasLocal(press.clientX, press.clientY);
    if (!local) { store.set(null); return; }
    const evs = longPressEvents(press);
    const d = core.dispatcherNow();
    store.set({
      pointerId: pending.pointerId,
      pointerType: pending.pointerType,
      client: { x: press.clientX, y: press.clientY },
      local,
      world: { ...press.world },
      viewId: core.target().id,
      startedAt: pending.startedAt,
      duration: pending.duration,
      armed: d.resolveOnly(evs.longpress, core.ctxNow()) !== null
        || d.resolveOnly(evs.contextmenu, core.ctxNow()) !== null,
    });
  };
}
