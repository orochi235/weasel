/**
 * What the hover channel reports: a `hover` for each move a binding hears, each naming what the last
 * one found under the pointer as its `from`, and the hover-off when the pointer leaves.
 */
import type { EventModifiers, HoverWhere } from '@weasel-js/gestures';
import { sameRoute, type DispatchCore, type SavedRoute } from '../dispatchCore';
import { underPointer, type UnderPointer } from '../surface/underPointer';

export type Hover = EventModifiers & { clientX: number; clientY: number };

/** What was found under the pointer at a point, where that maps to in the world, and the view it was routed to. */
type Facts = { at: Hover; world: { x: number; y: number }; where: UnderPointer; view: SavedRoute };

const whereOf = ({ affordance, bodyTarget, bodyKind }: UnderPointer): HoverWhere => ({
  ...(affordance !== undefined ? { affordance } : {}),
  ...(bodyTarget !== undefined ? { bodyTarget } : {}),
  ...(bodyKind !== undefined ? { bodyKind } : {}),
});

type Core = Pick<DispatchCore, 'toWorld' | 'target' | 'dispatch' | 'saveRoute' | 'restoreRoute'>;

export function hoverReports(core: Core, pointersHeld: () => number) {
  const { toWorld, target, dispatch } = core;
  /** What was last found under the pointer, whether or not a hover told a view of it. */
  let sample: Facts | null = null;
  /** Whether the pointer moved under a press no binding heard since `sample` was taken. */
  let stale = false;
  /** The last hover dispatched, whose view is owed the hover-off for it. */
  let owed: Facts | null = null;

  /** What is under the pointer at `at`, or null where the point maps to nothing in the world. */
  const factsAt = (at: Hover): Facts | null => {
    const world = toWorld(at.clientX, at.clientY);
    return world && { at, world, where: underPointer(target(), at, world), view: core.saveRoute() };
  };

  /** Send the hover-off owed, if any, for a pointer now at `now`, holding its modifiers: from where `to` found it, in the
   *  same view, or else where the hover did. `crossed` for another view on the surface. A view that closed hears none. */
  const settle = (now: Hover, to: Facts | null, how: { crossed?: true } = {}): boolean => {
    const off = owed;
    owed = null;
    if (!off) return false;
    const last = to && sameRoute(to.view, off.view) ? to : off;
    const routed = core.saveRoute();
    try {
      if (!core.restoreRoute(off.view)) return false;
      const { clientX, clientY } = last.at;
      const w = toWorld(clientX, clientY) ?? last.world;
      return dispatch({
        kind: 'hover', off: true, ...how, x: w.x, y: w.y, clientX, clientY,
        ...last.where, altKey: now.altKey, ctrlKey: now.ctrlKey, metaKey: now.metaKey, shiftKey: now.shiftKey,
        from: whereOf(off.where),
      }) === 'handled';
    } finally { core.restoreRoute(routed, true); }
  };

  const settleCrossing = (at: Hover) => {
    if (!sample && !owed) return false;
    const route = target();
    const crossed = sample !== null && !sameRoute(sample.view, route);
    if (crossed) {
      sample = null;
      stale = false;
    }
    return owed !== null && !sameRoute(owed.view, route) && settle(at, null, { crossed: true });
  };

  const forget = (): void => {
    sample = null;
    stale = false;
    owed = null;
  };

  return {
    owesExit: () => owed !== null,
    /** What was last found under `at`, if it was found there in the view routed now. */
    whereAt: (at: Hover): UnderPointer | undefined => (sample?.at === at && sameRoute(sample.view, core.saveRoute()) ? sample.where : undefined),
    /** Report a hover at `at`. */
    hover(at: Hover): boolean {
      const handled = settleCrossing(at);
      const next = factsAt(at);
      if (!next) {
        const ended = settle(at, null);
        forget();
        return handled || ended;
      }
      const w = next.world;
      const from = sample && sameRoute(sample.view, next.view) ? { from: whereOf(sample.where) } : {};
      const held = pointersHeld() > 0 ? { held: true } : {};
      sample = owed = next;
      stale = false;
      const result = dispatch({ kind: 'hover', x: w.x, y: w.y, clientX: at.clientX, clientY: at.clientY, ...next.where, ...from, ...held });
      return handled || result === 'handled';
    },
    /** The pointer moved under a press no binding hears. */
    unheard(at: Hover): void {
      settleCrossing(at);
      if (sample) stale = true;
    },
    /** The pointer let go at `at`: the next hover's `from` is there, not where it was pressed. */
    released(at: Hover): void {
      settleCrossing(at);
      if (!stale && sample?.at.clientX === at.clientX && sample.at.clientY === at.clientY) return;
      const next = factsAt(at);
      if (!next) return;
      sample = next;
      stale = false;
    },
    /** The pointer, last at `at`, left: report the hover-off to the view it last hovered in. */
    leave(at: Hover | null): void {
      const now = at ?? owed?.at;
      if (now && owed) settle(now, stale ? factsAt(now) : sample);
      forget();
    },
    forget,
  };
}
