import {
  createPointerRecognizer, DOUBLE_CLICK_MAX_MS, isElement, pressButtonOf, TAP_THRESHOLD_PX,
  type DragSpec, type InputEvent, type PointerSample, type RecognizerClock,
} from '@weasel-js/gestures';
import { after } from '@weasel-js/registry';
import { capturedPresses } from './capturePresses';
import { specOf, take, type CaptureKind, type CapturedSpec } from './captureSpec';

/** The thresholds a capture reads, each defaulting to its constant: the whole set the dispatcher's pointer channel
 *  reads from the kit settings, so a capture tells gestures apart as a canvas does. */
export interface CaptureThresholds {
  dragPx?: number;
  doubleClickMs?: number;
  doubleClickPx?: number;
  longPressMs?: number;
  tapPx?: number;
}

const sampleOf = (e: PointerEvent): PointerSample => ({
  pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, target: e.target, timeStamp: e.timeStamp,
  altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
});

const browserClock: RecognizerClock = {
  now: () => performance.now(),
  setTimer: (fn, ms) => after(ms, fn),
  clearTimer: (cancel) => { (cancel as () => void)(); },
};

/** A running {@link capturePointer}. */
export interface PointerCapture {
  /** Settle: recognize nothing more, and keep taking what is left of each press from the page. */
  stop(): void;
  /** Settle on a click held back for a double click, if one is; whether one was. */
  flush(): boolean;
}

/** A click held back for the double click it may start, which every later gesture settles on first. */
interface ClickHold {
  /** Hold the first click; settle on it at a second the recognizer reads as no double click. */
  click(spec: CapturedSpec): void;
  /** Settle on `spec`, unless a held click came first. */
  settle(spec: CapturedSpec): void;
  /** Settle on the held click, if there is one; whether there was. */
  flush(): boolean;
  cancel(): void;
}

function createClickHold(waitMs: number, done: (spec: CapturedSpec) => void): ClickHold {
  let held: CapturedSpec | null = null;
  let cancel = (): void => {};
  return {
    click: (spec) => {
      if (held) {
        // The recognizer follows this click with its double click, if it makes one, in the same call.
        const first = held;
        queueMicrotask(() => { done(first); });
        return;
      }
      held = spec;
      cancel = after(waitMs, () => { done(spec); });
    },
    settle: (spec) => { done(held ?? spec); },
    flush: () => {
      if (!held) return false;
      done(held);
      return true;
    },
    cancel: () => { cancel(); },
  };
}

/**
 * Listen, through `listen`, for the next pointer gesture of `kinds` and hand
 * its spec to `done`. A press goes through the
 * dispatcher's recognizer, so a click and a drag part where they do on a canvas.
 */
export function capturePointer(
  target: EventTarget,
  kinds: ReadonlySet<CaptureKind>,
  apple: boolean,
  thresholds: CaptureThresholds,
  listen: (type: string, fn: (e: Event) => void) => void,
  done: (spec: CapturedSpec) => void,
): PointerCapture {
  const hold = createClickHold(thresholds.doubleClickMs ?? DOUBLE_CLICK_MAX_MS, done);

  const recognized = (ev: InputEvent): 'handled' | 'unhandled' => {
    switch (ev.kind) {
      case 'pointerdown': {
        // Without `stage` it is the press held back until it crossed the drag threshold.
        if (ev.pointerId === undefined || ('stage' in ev && ev.stage === 'press')) return 'unhandled';
        const press = presses.get(ev.pointerId);
        if (press) press.drag = ev;
        return 'unhandled';
      }
      case 'click': {
        if (!kinds.has('click')) return 'unhandled';
        const spec = specOf('click', ev, apple);
        if (kinds.has('doubleClick')) hold.click(spec);
        else done(spec);
        return 'handled';
      }
      case 'doubleclick':
        if (!kinds.has('doubleClick')) return 'unhandled';
        done(specOf('doubleClick', ev, apple));
        return 'handled';
      case 'contextmenu':
        if (!kinds.has('contextMenu')) return 'unhandled';
        hold.settle(specOf('contextMenu', ev, apple));
        return 'handled';
      default:
        return 'unhandled';
    }
  };

  const recognizer = createPointerRecognizer({
    clock: browserClock,
    dragPx: () => thresholds.dragPx,
    doubleClickMs: () => thresholds.doubleClickMs,
    doubleClickPx: () => thresholds.doubleClickPx,
    longPressMs: () => thresholds.longPressMs,
    tapPx: () => thresholds.tapPx,
    sink: { dispatch: recognized, multiTouchInFlight: () => false },
  });

  const presses = capturedPresses(target, { tapPx: () => thresholds.tapPx ?? TAP_THRESHOLD_PX, noPan: kinds.has('drag') }, {
    moved: (e) => { recognizer.move(sampleOf(e)); },
    released: (e, { drag, menu }) => {
      // A primary press that raised a menu and stayed put is that menu, where one is asked for, not a click.
      if (menu && !drag && kinds.has('contextMenu')) {
        recognizer.cancel(e.pointerId);
        hold.settle(specOf('contextMenu', menu, apple));
        return;
      }
      recognizer.release(sampleOf(e));
      if (!drag || !kinds.has('drag')) return;
      const spec: DragSpec = specOf('drag', drag, apple);
      hold.settle(drag.pointerButton && drag.pointerButton !== 'primary' ? { ...spec, button: drag.pointerButton } : spec);
    },
    lost: (pointerId) => { recognizer.cancel(pointerId); },
    pressMenu: (e, pointerIds) => {
      for (const id of pointerIds) {
        const press = presses.get(id);
        if (press?.button !== 'primary') continue;
        // A touch or pen hold the platform reports itself: the recognizer's own long press, ahead of its timer.
        if (press.pointerType === 'touch' || press.pointerType === 'pen') {
          if (recognizer.takeHold(id)) return;
          continue;
        }
        // A mouse's (Ctrl on a Mac) waits for the press's release or travel, as a secondary press's does.
        press.menu = e;
        return;
      }
    },
    menu: (e) => {
      if (!kinds.has('contextMenu') || !e.composedPath().includes(target)) return;
      take(e);
      hold.settle(specOf('contextMenu', e, apple));
    },
  });

  listen('pointerdown', (e) => {
    const p = e as PointerEvent;
    // Read as the dispatcher reads it: a pen's eraser is primary, and back and forward are the browser's.
    const button = pressButtonOf(p);
    if (!button) return;
    take(p);
    presses.add(p, button);
    // Keeps the moves coming while the pointer is over a frame or off the window. Duck-typed: the target may be
    // another window's element.
    if (isElement(target)) {
      try { target.setPointerCapture(p.pointerId); } catch { /* the pointer is already gone */ }
    }
    recognizer.press({ ...sampleOf(p), x: p.clientX, y: p.clientY, pointerType: p.pointerType, pointerButton: button });
  });

  return {
    stop: () => {
      hold.cancel();
      recognizer.reset();
      presses.settle();
    },
    flush: hold.flush,
  };
}
