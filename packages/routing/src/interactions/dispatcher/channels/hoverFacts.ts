/**
 * What the hover channel reports: a `hover` for each move a binding hears, each naming what the last
 * one found under the pointer as its `from`, and the hover-off when the pointer leaves.
 */
import type { EventModifiers, HoverWhere } from '@weasel-js/gestures';
import type { DispatchCore } from '../dispatchCore';
import { underPointer, type UnderPointer } from '../underPointer';

export type Hover = EventModifiers & { clientX: number; clientY: number };

/** What a hover found under the pointer, and the view it was routed to. */
type Facts = { at: Hover; world: { x: number; y: number }; where: UnderPointer; view: string | null };

const whereOf = ({ affordance, bodyTarget, bodyKind }: UnderPointer): HoverWhere => ({
  ...(affordance !== undefined ? { affordance } : {}),
  ...(bodyTarget !== undefined ? { bodyTarget } : {}),
  ...(bodyKind !== undefined ? { bodyKind } : {}),
});

type Core = Pick<DispatchCore, 'toWorld' | 'target' | 'dispatch' | 'routedView' | 'setRoutedView'>;

export function hoverReports(core: Core, pointersHeld: () => number) {
  const { toWorld, target, dispatch } = core;
  let facts: Facts | null = null;
  /** Whether the pointer moved under a press no binding heard since `facts` were taken. */
  let stale = false;

  const factsAt = (at: Hover): Facts | null => {
    const world = toWorld(at.clientX, at.clientY);
    return world && { at, world, where: underPointer(target(), at, world), view: core.routedView() };
  };

  /** Report the hover-off for what `f` found, to the view it was found in, as leaving `from`, and with `crossed`, for
   *  another view on the surface. */
  const reportOff = (f: Facts, how: { from?: UnderPointer; crossed?: true } = {}): void => {
    const routed = core.routedView();
    core.setRoutedView(f.view);
    try {
      const w = toWorld(f.at.clientX, f.at.clientY) ?? f.world;
      dispatch({
        kind: 'hover', off: true, ...(how.crossed ? { crossed: true } : {}), x: w.x, y: w.y, clientX: f.at.clientX, clientY: f.at.clientY,
        ...f.where, from: whereOf(how.from ?? f.where),
      });
    } finally { core.setRoutedView(routed); }
  };

  return {
    /** What the last hover found under `at`, if it was taken there in the view routed now. */
    whereAt: (at: Hover): UnderPointer | undefined => (facts?.at === at && facts.view === core.routedView() ? facts.where : undefined),
    /** Report a hover at `at`. */
    hover(at: Hover): void {
      const next = factsAt(at);
      if (!next) return;
      // Crossing into another view leaves the last one, which hears its hover-off; the new one hovers from nothing.
      if (facts && facts.view !== next.view) {
        reportOff(facts, { crossed: true });
        facts = null;
      }
      const w = toWorld(at.clientX, at.clientY) ?? next.world;
      const from = facts ? { from: whereOf(facts.where) } : {};
      const held = pointersHeld() > 0 ? { held: true } : {};
      facts = next;
      stale = false;
      dispatch({ kind: 'hover', x: w.x, y: w.y, clientX: at.clientX, clientY: at.clientY, ...next.where, ...from, ...held });
    },
    /** The pointer moved under a press no binding hears. */
    unheard(): void { if (facts) stale = true; },
    /** The pointer let go at `at`: the next hover's `from` is there, not where it was pressed. */
    released(at: Hover): void {
      if (!stale) return;
      const next = factsAt(at);
      if (!next) return;
      // Let go in another view: the one it last hovered in hears its hover-off, as a hover crossing into it would send.
      if (facts && facts.view !== next.view) reportOff(facts, { crossed: true });
      facts = next;
      stale = false;
    },
    /** The pointer, last at `at`, left: report the hover-off to the view it last hovered in. */
    leave(at: Hover | null): void {
      const reported = facts;
      const moved = stale && at ? factsAt(at) : null;
      facts = null;
      stale = false;
      if (!reported) return;
      // From where it went unheard in that view, but leaving what the last hover reported, the hit its bindings heard.
      reportOff(moved?.view === reported.view ? moved : reported, { from: reported.where });
    },
    forget(): void {
      facts = null;
      stale = false;
    },
  };
}
