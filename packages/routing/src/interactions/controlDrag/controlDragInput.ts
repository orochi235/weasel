/**
 * The dispatcher behind one root's control drags: pointer presses alone, over the root's own actions. At rest it is
 * one listener for each phase its drags hear presses in, so none where it has no drags of its own. The dispatcher is built at a press and let go once no
 * drag is running, so a panel of controls holds one only for the control being dragged.
 */
import { isApplePlatform, pressedElementOf } from '@weasel-js/gestures';
import type { KitSettingsStore } from '@weasel-js/react';
import { createDepRegistry } from '../actions/depNode';
import type { Action } from '../actions/action';
import { createDispatchCore, takePressEarly } from '../dispatcher/dispatchCore';
import { createDispatcher } from '../dispatcher/dispatcher';
import type { DispatcherContext } from '../dispatcher/contract/dispatcherApi';
import type { DispatcherViewTarget } from '../dispatcher/contract/gestureDispatcherOptions';
import { listenerSet } from '../dispatcher/channels/listeners';
import { pointerInput } from '../dispatcher/channels/pointer';
import { controlDragAction, type ControlDrag, type ControlDragHost, type ControlDragRun } from './controlDrag';

/** What a root's control drags read, each thunk for the hook's latest render. */
export interface ControlDragSources {
  drags(): readonly ControlDrag[];
  kitSettings(): KitSettingsStore;
}

/** A press as a handler has it: the pointer event, or React's around it. */
export type ControlDragPress = PointerEvent | { readonly nativeEvent: PointerEvent };

export interface ControlDragInput {
  /** Listen on `root` in place of the element listened on before, canceling that one's drags. */
  listenOn(root: HTMLElement | null): void;
  /** Offer `press` to `drags` as a press on the element listened on, wherever it landed. Whether one began. */
  start(press: ControlDragPress, drags: readonly ControlDrag[]): boolean;
  /** Cancel each drag that says it is no longer live. */
  check(): void;
}

const NO_HOVER = { pressed: () => {}, moved: () => {}, released: () => {}, canceled: () => {}, onLeave: () => {} };
// The root is no canvas: pressing it takes neither the keys nor the active scope from one around it.
const NO_SCOPE = { activate: () => {}, isActive: () => false, holdsKeys: () => false };

type Phase = 'capture' | 'bubble';
const PHASES: readonly Phase[] = ['capture', 'bubble'];

/** `drags` by the phase each hears its press in, sorted again only for another list. */
function phases(drags: () => readonly ControlDrag[]): () => { readonly [P in Phase]: readonly ControlDrag[] } {
  let from: readonly ControlDrag[] | null = null;
  let sorted: { readonly [P in Phase]: readonly ControlDrag[] } = { capture: [], bubble: [] };
  return () => {
    const now = drags();
    if (now === from) return sorted;
    from = now;
    const capture = now.filter((d) => d.phase === 'capture');
    sorted = capture.length === 0 ? { capture, bubble: now } : { capture, bubble: now.filter((d) => d.phase !== 'capture') };
    return sorted;
  };
}

/** The actions for `drags`, made again only for another list. */
function actionsOf(drags: () => readonly ControlDrag[], host: ControlDragHost): () => readonly Action[] {
  let from: readonly ControlDrag[] | null = null;
  let made: readonly Action[] = [];
  return () => {
    const now = drags();
    if (now === from) return made;
    const ids = new Set(now.map((d) => d.id));
    if (ids.size < now.length) throw new Error(`useControlDrags: two drags share an id, among ${now.map((d) => `"${d.id}"`).join(', ')}`);
    from = now;
    made = now.map((d) => controlDragAction(d, host));
    return made;
  };
}

/** The dispatcher and pointer channel for `root`, with `idle` called as its last drag ends. */
function attach(root: HTMLElement, src: ControlDragSources, idle: () => void) {
  let disposed = false;
  let press: PointerEvent | null = null;
  let offered: readonly ControlDrag[] = [];
  let began = false;
  const firm = new Set<number>();
  const running = new Map<number, ControlDragRun>();
  let ending: { pointerId: number; by: 'missed' | 'escape' } | null = null;
  const keys = listenerSet();
  const win = root.ownerDocument.defaultView;
  const dragPx = (): number | undefined => src.kitSettings().get('gestures.dragPx');
  const actions = actionsOf(() => offered, {
    press: () => press,
    dragPx,
    began(pointerId, run, opens) {
      began = true;
      // A key's modifiers matter only to a drag under way.
      if (running.size === 0) {
        keys.on(win, 'keydown', pointer.modifiersChanged, true);
        keys.on(win, 'keyup', pointer.modifiersChanged, true);
      }
      running.set(pointerId, run);
      if (opens === 'travel') return;
      // What is drawn inside the root may be its caller's, and capture would take its click and its cursor from it.
      if (press && pressedElementOf(press) === root) pointer.capture(pointerId);
      else pointer.neverCapture(pointerId);
    },
    ended(pointerId) {
      running.delete(pointerId);
      firm.delete(pointerId);
      ending = null;
      if (running.size > 0) return;
      keys.removeAll();
      idle();
    },
    endedBy: (pointerId) => (ending?.pointerId === pointerId ? ending.by : null),
  });
  const dispatcher = createDispatcher();
  const target: DispatcherViewTarget = { id: null, dispatcher, affordanceAt: undefined, classifyTarget: undefined, clientToWorld: undefined };
  const ctx: DispatcherContext = {
    actions: { list: actions }, depRegistry: createDepRegistry(), activeToolId: null, hotkeyStack: [], entriesById: new Map(),
    apple: isApplePlatform(),
  };
  const core = createDispatchCore({
    canvas: root, root: () => target, views: () => undefined, clientToLocal: () => undefined, context: () => ctx,
    actions: () => NO_SCOPE, uses: () => {}, disposed: () => disposed,
  });
  const pointer = pointerInput(core, {
    longPress: () => undefined, kitSettings: src.kitSettings, onClick: () => undefined, onDoubleClick: () => undefined,
    clicks: { last: null }, hover: NO_HOVER, controls: () => 'take', presses: () => 'all', secondaryDrags: false, onlyOpened: true,
    // A control has no pinch: a second finger's press is offered to its drags as any second pointer's is.
    multitouch: false,
    firm: (pointerId) => firm.has(pointerId),
    endsBy: (pointerId, by) => { ending = by === 'missed' || by === 'escape' ? { pointerId, by } : null; },
  });
  return {
    /** Offers `e` to `drags`, ahead of whatever is inside the root with `first`. Whether one began. */
    press(e: PointerEvent, drags: readonly ControlDrag[], first: boolean): boolean {
      offered = drags;
      // Two drags sharing an id throw here, before the press opens anything.
      actions();
      press = e;
      began = false;
      // A pointer already dragging keeps the standing its own press had.
      if (first && !running.has(e.pointerId)) firm.add(e.pointerId);
      try {
        pointer.onPointerDown(e);
      } finally {
        press = null;
        if (!running.has(e.pointerId)) firm.delete(e.pointerId);
        if (running.size === 0) idle();
      }
      return began;
    },
    check(): void {
      for (const [pointerId, run] of [...running]) if (run.live?.() === false) pointer.cancel(pointerId);
    },
    dispose(): void {
      pointer.cancelHeld();
      disposed = true;
      pointer.dispose();
      dispatcher.cancelAll('cancel');
      keys.removeAll();
    },
  };
}

export function createControlDragInput(src: ControlDragSources): ControlDragInput {
  let root: HTMLElement | null = null;
  let attached: ReturnType<typeof attach> | null = null;
  const listening = { capture: false, bubble: false };
  const offer = (e: PointerEvent, drags: readonly ControlDrag[], first: boolean): boolean => {
    if (!attached) {
      const own = attach(root!, src, () => { if (attached === own) attached = null; });
      attached = own;
    }
    return attached.press(e, drags, first);
  };
  const offerFirst = (e: PointerEvent, drags: readonly ControlDrag[]): boolean => {
    if (!offer(e, drags, true)) return false;
    takePressEarly(e);
    return true;
  };
  const heardIn = phases(src.drags);
  const on = {
    capture: (e: PointerEvent): void => { offerFirst(e, heardIn().capture); },
    bubble: (e: PointerEvent): void => { offer(e, heardIn().bubble, false); },
  };
  const hear = (hears: { readonly [P in Phase]: readonly ControlDrag[] } | null): void => {
    for (const phase of PHASES) {
      const want = hears !== null && hears[phase].length > 0;
      if (want === listening[phase]) continue;
      listening[phase] = want;
      if (want) root?.addEventListener('pointerdown', on[phase], phase === 'capture');
      else root?.removeEventListener('pointerdown', on[phase], phase === 'capture');
    }
  };
  return {
    listenOn(next) {
      if (next !== root) {
        hear(null);
        const was = attached;
        attached = null;
        root = next;
        was?.dispose();
      }
      // A drag's cancel may have moved the root on.
      if (root === next) hear(root && heardIn());
    },
    start: (press, drags) => root !== null && drags.length > 0 && offerFirst('nativeEvent' in press ? press.nativeEvent : press, drags),
    check: () => attached?.check(),
  };
}
