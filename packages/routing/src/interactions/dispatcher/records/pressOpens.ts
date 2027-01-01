import type { InputEvent } from '../routes/matcher';
import type { Dispatcher, DispatcherContext, ResolveOnlyResult } from '../contract/dispatcherApi';

/** The ongoing action a primary `press` would start as it goes down, which then owns the pointer, or null where the
 *  press may still become a drag or a click. `press` is the copy a drag would open on. */
export function pressOpens(
  d: Pick<Dispatcher, 'resolveOnly'>, press: InputEvent & { kind: 'pointerdown' }, ctx: DispatcherContext,
): ResolveOnlyResult | null {
  const found = d.resolveOnly({ ...press, stage: 'press' }, ctx);
  return found?.action.invoker?.timing === 'ongoing' ? found : null;
}

/** The first action a press can open, as the eager action or after the drag threshold. */
export function resolvePress(
  d: Pick<Dispatcher, 'resolveOnly'>, press: InputEvent & { kind: 'pointerdown' }, ctx: DispatcherContext,
): ResolveOnlyResult | null {
  const primary = press.pointerButton === undefined || press.pointerButton === 'primary';
  return (primary ? pressOpens(d, press, ctx) : null) ?? d.resolveOnly(press, ctx);
}
