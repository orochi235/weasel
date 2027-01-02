/**
 * A sweep: one drag run across the items of a surface — a row of toggles, a
 * grid of cells — doing something to each item it reaches. It is an action
 * bound to `drag`, so the dispatcher settles it against every other binding:
 * a drag that names a target or a modifier outranks it, an action on another
 * tier outranks it on a tie, and an item running a drag of its own takes the
 * press before it opens. A press either sweeps or drags, never both.
 */
import { ANY_MODS, type DragSpec, type PointerDownSpec } from '@weasel-js/gestures';
import { ActionDisabledReason, type Action } from '../actions/action';
import type { WithoutKeyReach } from '../actions/binding';
import type { BindingOptions, InvocationCtx } from '../actions/invoker';
import type { ControlDrag } from '../controlDrag/controlDrag';
import { containsComposed, deepElementAt, flatParentOf } from '../elementAt';

/** One item a sweep reaches: its key, and the element `keyOf` named it from. */
export interface SweepItem<K> {
  key: K;
  element: Element;
}

/** The press a sweep would start from: the item pressed, and the gesture's context
 *  (modifiers, deps, the pointer) as the drag opens. */
export interface SweepPress<K> extends SweepItem<K> {
  ctx: InvocationCtx;
}

/** What one sweep does, from the press to the release. */
export interface SweepRun<K> {
  /**
   * The pointer reached `item`: first the pressed item, then each one after
   * it, in the order passed. Called whenever the item under the pointer
   * changes, so an item swept back over is entered again; an item a fast drag
   * crossed between two moves is entered too.
   */
  enter(item: SweepItem<K>): void;
  /** The sweep ended: released, or canceled (Escape, a lost pointer), when a
   *  run that changed something as it went puts it back. */
  end?(how: 'commit' | 'cancel'): void;
  /** Whether a control sweep can still run after its surface renders. */
  live?(): boolean;
}

type SweepSpec = DragSpec | PointerDownSpec;
type SweepBinding = SweepSpec | { spec: SweepSpec; opts?: WithoutKeyReach<BindingOptions<Record<string, unknown>>> };

/** What {@link createSweepAction} needs from the surface it sweeps. */
export interface SweepOptions<K> {
  /** Action id. Default `'sweep'`; a surface with two sweeps names them apart. */
  id?: string;
  label?: string;
  /** The element whose items are swept. Items outside it are never reached. */
  surface(): Element | null;
  /** The item `el` is, or `undefined` for an element that is not one (a disabled
   *  toggle, a gap). Asked of the element under the pointer and each ancestor up to the surface. */
  keyOf(el: Element): K | undefined;
  /**
   * Whether a press on `item` sweeps. Asked as the press is routed, so a
   * press it refuses falls through to the next binding that matches.
   * Default: every press on an item.
   */
  accepts?(item: SweepItem<K>, ctx: { deps?: InvocationCtx['deps'] }): boolean;
  /**
   * The drag or pointer-down binding that starts a sweep. Default {@link SWEEP_SPEC}: a drag under any
   * modifiers, which any drag naming a modifier or a target outranks. A
   * surface that sweeps only with Alt held, or only for a pen, says so here.
   */
  binding?: SweepSpec | SweepBinding[];
  /**
   * Start a sweep from `press`, or answer `null` to decline it as the drag
   * opens, when the modifiers, deps and pointer are all known: the drag is
   * then handed to the next binding that matches, as `accepts` would have.
   */
  begin(press: SweepPress<K>): SweepRun<K> | null;
}

/** A drag under any modifiers: the lowest-ranked drag binding there is. */
export const SWEEP_SPEC: DragSpec = {
  kind: 'drag',
  mods: ANY_MODS,
};

/** Travel, in CSS pixels, between the points hit-tested along one move, so a
 *  fast drag reaches every item it crosses. Smaller than any item worth sweeping. */
const STEP_PX = 4;
/** The most points hit-tested along one move: a move longer than this many steps is a jump, tested more sparsely. */
const MAX_STEPS = 4096;

/** The item under client point (`x`, `y`) in `surface`, read up the flat tree so items in its shadow root or slotted
 *  into it count, or `null`. */
function itemAt<K>(surface: Element, keyOf: SweepOptions<K>['keyOf'], x: number, y: number): SweepItem<K> | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return itemOf(surface, keyOf, deepElementAt(surface, x, y));
}

/** The item `el` is or is inside, up to `surface`, or `null`. */
function itemOf<K>(surface: Element, keyOf: SweepOptions<K>['keyOf'], from: Element | null): SweepItem<K> | null {
  if (!from || !containsComposed(surface, from)) return null;
  const root = surface.getRootNode() as Partial<ShadowRoot>;
  const parent = (el: Element): Element | null => {
    if (root.mode === 'closed' && el.parentElement === root.host) {
      return [...root.querySelectorAll!('slot')].find((slot) => slot.assignedNodes().includes(el)) ?? null;
    }
    return flatParentOf(el);
  };
  for (let el: Element | null = from; el && el !== surface; el = parent(el)) {
    const key = keyOf(el);
    if (key !== undefined) return { key, element: el };
  }
  return null;
}

/** Whether `b` is another item than `a`. A key that is an object may be built afresh on each call, so for one the
 *  element decides; otherwise the key does, so an element recycled for another item counts as a change. */
function isOther<K>(a: SweepItem<K> | null, b: SweepItem<K>): boolean {
  if (!a) return true;
  if (Object.is(a.key, b.key)) return false;
  return (typeof b.key !== 'object' && typeof b.key !== 'function') || b.key === null || a.element !== b.element;
}

type SweepPoint = { x: number; y: number };

function sweepDriver<K>(
  surface: Element, keyOf: SweepOptions<K>['keyOf'], run: SweepRun<K>, first: SweepItem<K>, from: SweepPoint,
) {
  let phase: 'idle' | 'active' | 'releasing' | 'ended' = 'idle';
  let current: SweepItem<K> | null = first;
  let last = from;

  const ended = (): boolean => phase === 'ended';
  const reach = (x: number, y: number): void => {
    const item = itemAt(surface, keyOf, x, y);
    if (ended()) return;
    if (!item) current = null;
    else if (isOther(current, item)) {
      current = item;
      run.enter(item);
    }
  };
  const travel = (to: SweepPoint): void => {
    if (!Number.isFinite(to.x) || !Number.isFinite(to.y)) return;
    const dx = to.x - last.x;
    const dy = to.y - last.y;
    const length = Math.hypot(dx, dy);
    const steps = Number.isFinite(length) ? Math.min(MAX_STEPS, Math.max(1, Math.ceil(length / STEP_PX))) : 1;
    for (let i = 1; i < steps && !ended(); i++) reach(last.x + (dx * i) / steps, last.y + (dy * i) / steps);
    if (!ended()) reach(to.x, to.y);
    last = to;
  };
  const begin = (): void => {
    phase = 'active';
    run.enter(first);
  };
  const finish = (how: 'commit' | 'cancel'): void => {
    if (ended()) return;
    const begun = phase !== 'idle';
    phase = 'ended';
    if (begun) run.end?.(how);
  };
  return {
    move(to: SweepPoint): void {
      if (phase === 'idle') begin();
      if (phase === 'active') travel(to);
    },
    end(how: 'commit' | 'cancel', at?: SweepPoint): void {
      if (how === 'cancel' || !at) {
        finish(how);
        return;
      }
      if (phase === 'releasing' || ended()) return;
      const firstEnter = phase === 'idle';
      phase = 'releasing';
      try {
        if (firstEnter) run.enter(first);
        if (!ended()) travel(at);
      } catch (error) {
        try {
          finish('cancel');
        } catch (cleanupError) {
          console.error(cleanupError);
        }
        throw error;
      }
      finish(how);
    },
  };
}

/**
 * An action that sweeps the items of `opts.surface()`, bound by default to
 * {@link SWEEP_SPEC} on the ambient tier: the lowest rank a drag binding can hold. Its
 * points are client pixels, so the surface's dispatcher leaves
 * `clientToWorld` unset; a surface whose items are controls sets
 * `controls: 'take'` on it.
 */
export function createSweepAction<K>(opts: SweepOptions<K>): Action {
  const pressed = (at: { x: number; y: number } | undefined): SweepItem<K> | null => {
    const surface = opts.surface();
    return surface && at ? itemAt(surface, opts.keyOf, at.x, at.y) : null;
  };
  return {
    id: opts.id ?? 'sweep',
    label: opts.label ?? 'Sweep',
    defaultBinding: opts.binding ?? SWEEP_SPEC,
    enabled: (deps, at) => {
      const item = pressed(at);
      return item !== null && (opts.accepts?.(item, { deps }) ?? true) ? true : ActionDisabledReason.NotApplicable;
    },
    invoker: {
      timing: 'ongoing',
      start(ctx) {
        const first = pressed(ctx.drag?.start ?? ctx.world);
        const surface = opts.surface();
        if (!first || !surface) return {};
        // An empty handle hands the drag on to the next candidate.
        const run = opts.begin({ ...first, ctx });
        if (!run) return {};
        const driver = sweepDriver(surface, opts.keyOf, run, first, ctx.drag?.start ?? ctx.world);
        try {
          driver.move(ctx.world);
        } catch (error) {
          try {
            driver.end('cancel');
          } catch (cleanupError) {
            console.error(cleanupError);
          }
          throw error;
        }
        // A release the page never saw says nothing of where the pointer was let go: the sweep ends at its last held
        // point, as the control drag's does, rather than crossing to where the pointer came back.
        return {
          kind: 'sweep',
          onMove: (move) => { if (move.unseenRelease !== true) driver.move(move.world); },
          onEnd: (end, how) => { driver.end(how, end.unseenRelease === true ? undefined : end.world); },
        };
      },
    },
  };
}

/**
 * The same sweep as a control drag, for `useControlDrags` on the surface: a surface with no dispatcher and no
 * providers of its own. `begin` is asked at the press, which a `null` leaves to the next drag, and a press released
 * short of the drag threshold enters no item and never hears `end`.
 */
export function createSweepDrag<K>(opts: Omit<SweepOptions<K>, 'binding'>): ControlDrag {
  // A sweep belongs to the pointer that began it: a second pointer's press, a finger beside the first, starts none.
  let sweeping = false;
  return {
    id: opts.id ?? 'sweep',
    label: opts.label ?? 'Sweep',
    opens: 'travel',
    begin(press, ctx) {
      if (sweeping) return null;
      const surface = opts.surface();
      const first = surface && itemOf(surface, opts.keyOf, press.element);
      if (!surface || !first || opts.accepts?.(first, { deps: ctx.deps }) === false) return null;
      const run = opts.begin({ ...first, ctx });
      if (!run) return null;
      const driver = sweepDriver(surface, opts.keyOf, run, first, press.at);
      sweeping = true;
      return {
        move: driver.move,
        live: run.live,
        end: (how, release, why) => {
          sweeping = false;
          driver.end(how, why === 'missed' ? undefined : release?.at);
        },
      };
    },
  };
}
