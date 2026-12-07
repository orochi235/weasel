/**
 * A segmented bar's sweep: a drag across its segments sets each one it
 * reaches to what the press set the pressed one to, through the bar's
 * selection model; pressed with Alt, it solos the segments it reaches
 * (ui-input's `soloSweepFrom`). A pointer-only dispatcher of its own on the bar's row runs
 * it, so the drag is settled by the gesture system like any other: a segment
 * running a drag of its own, or a nested surface, takes the press instead. A
 * segment's slot is never swept, nor is a bar nested in it.
 */
import { ActionsProvider, ActiveToolContextProvider, DepRegistryProvider, useAction, useActionsRegistry, useGestureDispatcher } from '@weasel-js/routing/react';
import { createSweepAction, type ModifierState } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { useEffect, useMemo, useRef, type ReactElement, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { SLOT_ATTR } from './segmentCell';
import { createLiveSelectionModel, refill, soloSweepFrom, sweepFrom, type SelectionModel, type SelectState } from '@weasel-js/ui-input';

/** The attribute naming a segment's index, which is what a sweep reaches. */
export const SWEEP_INDEX_ATTR = 'data-sweep-index';

/** The press a segmented bar's sweep would start from. */
export interface SegmentSweepPress<V> {
  /** The segment pressed. */
  value: V;
  /** Its state as pressed. The sweep sets every segment it reaches to the opposite of `'on'`. */
  state: SelectState;
  modifiers: ModifierState;
}

/** What turns a segmented bar's sweep on: always, or per press. */
export type SegmentSweep<V> = boolean | ((press: SegmentSweepPress<V>) => boolean);

/** How a sweep ended: released (`'commit'`), canceled by Escape with its pointer still down (`'cancel'`), or its
 *  pointer lost (`'lost'`), which no click follows. */
export type SweepEnd = 'commit' | 'cancel' | 'lost';

export interface SegmentSweeperProps<V> {
  rootRef: RefObject<HTMLElement | null>;
  values: readonly V[];
  /** Whether segment `index` can be swept: not disabled. */
  sweepable(index: number): boolean;
  model: SelectionModel;
  sweep: SegmentSweep<V>;
  /** A sweep that leaves nothing on turns everything on as it ends. */
  refill?: boolean;
  /** Called as a sweep ends, with the pointer that pressed it, so the click its release makes is not taken for a press. */
  swept(how: SweepEnd, pointer?: number): void;
}

/** A click guard for a bar with a sweep: `swept` as a sweep ends, and `sweeping()` is true until the click its
 *  release makes has passed. A canceled sweep's pointer is still down, so its guard holds until that pointer's release,
 *  or until it presses again or a key is pressed; another pointer's press leaves it held. It listens in the document
 *  `root` is in, and a guard whose bar has unmounted ignores `swept`. */
export function useSweepGuard(root?: RefObject<Element | null>): { swept: (how?: SweepEnd, pointer?: number) => void; sweeping: () => boolean } {
  const just = useRef(false);
  const listening = useRef<(() => void) | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      listening.current?.();
    };
  }, []);
  return {
    swept: (how = 'commit', pointer) => {
      listening.current?.();
      if (!mounted.current) return;
      just.current = true;
      const clear = (): void => { just.current = false; };
      if (how !== 'cancel') {
        setTimeout(clear, 0);
        return;
      }
      const doc = root?.current?.ownerDocument ?? document;
      const ours = (event: PointerEvent): boolean => pointer === undefined || event.pointerId === pointer;
      const released = (event: PointerEvent): void => {
        if (!ours(event)) return;
        stop();
        setTimeout(clear, 0);
      };
      const pressed = (event: PointerEvent): void => {
        if (!ours(event)) return;
        stop();
        clear();
      };
      const keyed = (event: KeyboardEvent): void => {
        if (event.repeat || event.key === 'Escape' || MODIFIER_KEYS.has(event.key)) return;
        stop();
        clear();
      };
      const stop = (): void => {
        if (listening.current === stop) listening.current = null;
        doc.removeEventListener('pointerup', released, true);
        doc.removeEventListener('pointercancel', released, true);
        doc.removeEventListener('pointerdown', pressed, true);
        doc.removeEventListener('keydown', keyed, true);
      };
      doc.addEventListener('pointerup', released, true);
      doc.addEventListener('pointercancel', released, true);
      doc.addEventListener('pointerdown', pressed, true);
      doc.addEventListener('keydown', keyed, true);
      listening.current = stop;
    },
    sweeping: () => just.current,
  };
}

const MODIFIER_KEYS = new Set(['Alt', 'Control', 'Meta', 'Shift']);

const CHANNELS = { pointer: true, wheel: false, pinch: false, contextMenu: false, ingest: false, carry: false } as const;
const NO_ENTRIES = new Map();

/** Whether `a` and `b` list the same values in the same order. */
function sameValues<V>(a: readonly V[], b: readonly V[]): boolean {
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

/** Sets each segment of the bar `now` draws whose value `was` holds back to on or off as `was` says. */
function revertByValue<V>(was: ReadonlyMap<V, boolean>, now: { values: readonly V[]; model: SelectionModel }): void {
  const changes = new Map<number, boolean>();
  now.values.forEach((v, i) => {
    const on = was.get(v);
    if (on !== undefined && (now.model.stateOf(i) === 'on') !== on) changes.set(i, on);
  });
  if (changes.size > 0) now.model.edit().apply(changes);
}

/** The pointer that last pressed in `root`, which is the one a sweep starting there runs on, and whether it is still
 *  down. Its release is heard from mount on, ahead of the pointer session a press opens, so a cancel that session
 *  reports for a lifted pointer finds it already gone. */
function usePressingPointer(root: RefObject<HTMLElement | null>): RefObject<{ id?: number; down: boolean }> {
  const pointer = useRef<{ id?: number; down: boolean }>({ down: false });
  useEffect(() => {
    const el = root.current;
    if (el === null) return;
    const doc = el.ownerDocument;
    const pressed = (event: PointerEvent): void => { pointer.current = { id: event.pointerId, down: true }; };
    const lifted = (event: PointerEvent): void => { if (event.pointerId === pointer.current.id) pointer.current.down = false; };
    el.addEventListener('pointerdown', pressed, true);
    doc.addEventListener('pointerup', lifted, true);
    doc.addEventListener('pointercancel', lifted, true);
    return () => {
      el.removeEventListener('pointerdown', pressed, true);
      doc.removeEventListener('pointerup', lifted, true);
      doc.removeEventListener('pointercancel', lifted, true);
    };
  }, [root]);
  return pointer;
}

function Dispatch<V>(props: SegmentSweeperProps<V>): null {
  const latest = useLatest(props);
  const pointer = usePressingPointer(props.rootRef);
  const registry = useActionsRegistry();
  const action = useMemo(() => createSweepAction<number>({
    surface: () => latest.current.rootRef.current,
    keyOf: (el) => {
      // A bar nested in a segment's slot numbers its own segments, and they are not this bar's.
      const slot = el.closest(`[${SLOT_ATTR}]`);
      if (slot && latest.current.rootRef.current?.contains(slot)) return undefined;
      const raw = el.getAttribute(SWEEP_INDEX_ATTR);
      const index = raw === null ? NaN : Number(raw);
      return Number.isInteger(index) && latest.current.sweepable(index) ? index : undefined;
    },
    begin: ({ key, ctx }) => {
      const p = latest.current;
      const state = p.model.stateOf(key);
      if (typeof p.sweep === 'function' && !p.sweep({ value: p.values[key]!, state, modifiers: ctx.modifiers })) return null;
      // Each step reports through the bar's latest model, and renders before the next, so its handler sees the
      // value it now holds even when one move reaches several segments.
      const model = createLiveSelectionModel(() => latest.current.model, () => latest.current.values.length);
      const sweepable = (index: number): boolean => latest.current.sweepable(index);
      const run = ctx.modifiers.alt
        ? soloSweepFrom(model, key, p.values.length, sweepable)
        : sweepFrom(model, key);
      // The run counts segments by their place at the press. Once the bar's values move, it reaches no more, and a
      // cancel puts each segment back by its value.
      const pressed = p.values;
      const was = new Map(pressed.map((v, i) => [v, p.model.stateOf(i) === 'on']));
      const moved = (): boolean => !sameValues(latest.current.values, pressed);
      const undo = (): void => (moved() ? revertByValue(was, latest.current) : run.revert());
      const by = pointer.current.id;
      // A bar portaled into another frame hears its keys in that frame's window.
      const win = p.rootRef.current?.ownerDocument.defaultView ?? window;
      let over = false;
      const finish = (end: 'commit' | 'cancel'): void => {
        if (over) return;
        over = true;
        win.removeEventListener('keydown', onKey, true);
        // Escape and a blur cancel with the pointer still down, to click as it releases; a lost pointer makes no click.
        const how: SweepEnd = end === 'cancel' && !pointer.current.down ? 'lost' : end;
        latest.current.swept(how, by);
        if (how !== 'commit') undo();
        else if (latest.current.refill) refill(latest.current.model, latest.current.values.length, latest.current.sweepable);
      };
      // The dispatcher hears no keys here, so the sweep takes its own Escape, and stops it there as a drag's does.
      const onKey = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape' || event.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        finish('cancel');
      };
      win.addEventListener('keydown', onKey, true);
      return {
        enter: ({ key: index }) => { if (!over && !moved()) flushSync(() => run.reach(index)); },
        end: finish,
      };
    },
  }), [latest, pointer]);
  useAction(action);
  useGestureDispatcher({
    canvasRef: props.rootRef,
    actions: registry!,
    entriesById: NO_ENTRIES,
    keyboard: false,
    hears: 'own',
    controls: 'take',
    channels: CHANNELS,
  });
  return null;
}

/** Mounts the sweep's dispatcher on a segmented bar's row. Renders nothing. */
export function SegmentSweeper<V>(props: SegmentSweeperProps<V>): ReactElement {
  return (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Dispatch {...props} />
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
}
