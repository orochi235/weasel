import { clientToCanvas, useLatest } from '@weasel-js/core';
import { as2DView, DEFAULT_VIEW, labScreenToWorld, labWorldToScreen, type RenderContext } from '@weasel-js/labkit';
import { useControlDrags } from '@weasel-js/routing/react';
import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import type { RoutingConfig } from './config';
import type { RouteState } from './layers';
import { route, type Point, type Rect } from './route';

type Ctx = RenderContext<RouteState, RoutingConfig>;
type Which = keyof RouteState;

const NAMES: Record<Which, string> = { from: 'Move the first box', to: 'Move the second box' };
/** How far an arrow key moves a box, in world units. */
const NUDGE = 10;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE],
};

/** The drags in progress over both boxes, which make one undo step between them. */
interface Drags {
  live: Set<Which>;
  /** Whether any of them has drafted a state that is still to be settled. */
  drafted: boolean;
}

const viewOf = (ctx: Ctx) => as2DView(ctx.trial.view) ?? DEFAULT_VIEW;
/** A write that puts one box at `box` and leaves the other where the state has it by then. */
const placing = (which: Which, box: Rect) => (state: RouteState): RouteState => ({ ...state, [which]: box });

/** A handle over one box: a drag moves the box as one undo step, and so does each arrow key. A press on a control
 *  is one the trial's camera leaves alone, so the camera still pans from anywhere else. */
function BoxHandle({ ctx, which, drags }: { ctx: Ctx; which: Which; drags: RefObject<Drags> }) {
  const view = viewOf(ctx);
  const box = ctx.state[which];
  const at = labWorldToScreen(box, view);
  const place = {
    '--routing-x': `${at.x}px`, '--routing-y': `${at.y}px`,
    '--routing-w': `${box.width * view.zoom}px`, '--routing-h': `${box.height * view.zoom}px`,
  } as CSSProperties;
  const handle = useRef<HTMLDivElement>(null);
  const latest = useLatest({ ctx });

  // --8<-- [start:handle-drag]
  useControlDrags(handle, [{
    id: `routing.move.${which}`,
    label: NAMES[which],
    opens: 'press',
    begin({ element, at: press, event }) {
      const { live } = drags.current;
      if (live.has(which)) return null;
      // The pointer's place in the world, read on every move through the stage the handles are placed in and the
      // camera as they are now: a scroll or a zoom partway through a drag keeps the box under the pointer, and a stage
      // shown scaled has its scale divided out.
      const stage = element.parentElement;
      const worldAt = (p: Point): Point | null => {
        const local = stage && clientToCanvas(stage, p.x, p.y);
        return local && labScreenToWorld({ x: local[0], y: local[1] }, viewOf(latest.current.ctx));
      };
      const grip = worldAt(press);
      if (!grip) return null;
      live.add(which);
      event.preventDefault();
      handle.current?.focus({ preventScroll: true });
      const start = latest.current.ctx.state[which];
      let last = start;
      const draft = (p: Point) => {
        const now = worldAt(p);
        // A stage a transform flattens has no point under the pointer: the box stays where the last move put it.
        if (!now) return;
        last = { ...start, x: start.x + now.x - grip.x, y: start.y + now.y - grip.y };
        drags.current.drafted = true;
        latest.current.ctx.draftState(placing(which, last));
      };
      return {
        move: draft,
        end(how, release, why) {
          live.delete(which);
          if (how === 'cancel') last = start;
          else if (why === 'release' && release?.moved) draft(release.at);
          if (!drags.current.drafted) return;
          // Each move is a draft, and the last drag to end settles them all into one step. Settled where they
          // began, they record no step at all.
          const { draftState, setState } = latest.current.ctx;
          if (live.size > 0) return draftState(placing(which, last));
          drags.current.drafted = false;
          setState(placing(which, last));
        },
      };
    },
  }]);
  // --8<-- [end:handle-drag]

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = Object.hasOwn(ARROWS, e.key) ? ARROWS[e.key] : undefined;
    if (!step) return;
    e.preventDefault();
    // The pointer has the edit until it lets go: a nudge now would settle its drafts, and its next move undo the nudge.
    if (drags.current.live.size > 0) return;
    ctx.setState((state) => {
      const from = state[which];
      return placing(which, { ...from, x: from.x + step[0], y: from.y + step[1] })(state);
    });
  };

  return (
    <div
      ref={handle}
      role="button"
      tabIndex={0}
      aria-label={NAMES[which]}
      className="routing-handle"
      style={place}
      onKeyDown={onKeyDown}
    />
  );
}

// --8<-- [start:box-handles]
/** The route instrument's overlay: a handle over each box, and the auto levers' values reported to the panel. */
export function BoxHandles({ ctx }: { ctx: Ctx }) {
  const { side, stub } = route(ctx.state.from, ctx.state.to, ctx.config);
  const { reportAuto } = ctx;
  // Pinning a lever ends its report, so handing it back has to report again, even at the same value.
  const autoSide = ctx.config.side === undefined;
  const autoStub = ctx.config.stub === undefined;
  useEffect(() => reportAuto('side', autoSide ? side : undefined), [reportAuto, autoSide, side]);
  useEffect(() => reportAuto('stub', autoStub ? stub : undefined), [reportAuto, autoStub, stub]);
  const drags = useRef<Drags>({ live: new Set(), drafted: false });
  // Boxes that are not drawn have no handles. Hiding them during a drag cancels it, as its handle goes.
  if (!ctx.trial.visibleLayers.includes('boxes')) return null;
  return (
    <>
      <BoxHandle ctx={ctx} which="from" drags={drags} />
      <BoxHandle ctx={ctx} which="to" drags={drags} />
    </>
  );
}
// --8<-- [end:box-handles]
