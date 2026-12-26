import { useLatest } from '@weasel-js/core';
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
  /** The step they are drafting, once one of them has drafted: the state they last wrote, and the config it began
   *  under. Anything else that changes either ends every drag, which then writes nothing more. */
  step: { wrote: RouteState; config: RoutingConfig } | null;
  /** Counts the times something else ended the drags, so a drag begun before knows it is over. */
  ended: number;
}

/** Whether two plain values hold the same, read through every object in them. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}

/** Whether the trial still holds what the drags wrote, under the config their step began with: either, where only one
 *  is given. */
const holds = ({ step }: Drags, state?: RouteState, config?: RoutingConfig) =>
  step === null
  || ((state === undefined || same(state, step.wrote)) && (config === undefined || same(config, step.config)));

/** Ends every drag in progress, as something else has changed the trial under them: the next press starts clean. */
function endAll(drags: Drags) {
  drags.live.clear();
  drags.step = null;
  drags.ended++;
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
  const latest = useLatest({ ctx, at });

  // --8<-- [start:handle-drag]
  useControlDrags(handle, [{
    id: `routing.move.${which}`,
    label: NAMES[which],
    opens: 'press',
    begin({ element, at: press, event }) {
      const { live } = drags.current;
      if (live.has(which)) return null;
      live.add(which);
      event.preventDefault();
      handle.current?.focus({ preventScroll: true });
      const start = latest.current.ctx.state[which];
      const ended = drags.current.ended;
      const over = () => drags.current.ended !== ended;
      // The page's point where the camera's screen starts, and the pointer's place in the world, read through the
      // camera as it is now, so a zoom partway through a drag keeps the box under the pointer.
      const corner = element.getBoundingClientRect();
      const origin = { x: corner.left - latest.current.at.x, y: corner.top - latest.current.at.y };
      const worldAt = (p: Point) =>
        labScreenToWorld({ x: p.x - origin.x, y: p.y - origin.y }, viewOf(latest.current.ctx));
      const grip = worldAt(press);
      let last = start;
      // A write puts the box at `last`, unless something else has changed the boxes since the drags last wrote, which
      // the stored state shows before a render does: then it writes the same state, which records nothing.
      const write = (how: Ctx['draftState']) => how((state) => {
        const d = drags.current;
        if (over()) return state;
        if (!holds(d, state)) {
          endAll(d);
          return state;
        }
        const next = placing(which, last)(state);
        d.step = { wrote: next, config: d.step?.config ?? latest.current.ctx.config };
        return next;
      });
      const draft = (p: Point) => {
        if (over()) return;
        const now = worldAt(p);
        last = { ...start, x: start.x + now.x - grip.x, y: start.y + now.y - grip.y };
        write(latest.current.ctx.draftState);
      };
      return {
        move: draft,
        end(how, release, why) {
          // Ended by another edit, the drag leaves that edit standing and writes nothing.
          if (over()) return;
          const d = drags.current;
          // A settings write since the last render shows only in the config; each write checks the boxes itself, against
          // the stored state, which a draft just made here is already in and the last render's is not.
          if (!holds(d, undefined, latest.current.ctx.config)) return endAll(d);
          live.delete(which);
          if (how === 'cancel') last = start;
          else if (why === 'release' && release?.moved) draft(release.at);
          if (over() || d.step === null) return;
          // Each move is a draft, and the last drag to end settles them all into one step. Settled where they
          // began, they record no step at all.
          const { draftState, setState } = latest.current.ctx;
          if (live.size > 0) return write(draftState);
          write(setState);
          d.step = null;
        },
        // Asked after each render: an undo, a redo, or a settings write since the drags last wrote ends them all.
        live() {
          if (over()) return false;
          if (holds(drags.current, latest.current.ctx.state, latest.current.ctx.config)) return true;
          endAll(drags.current);
          return false;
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
  const drags = useRef<Drags>({ live: new Set(), step: null, ended: 0 });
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
