// The sink and the observer are called synchronously, and may reset the recognizer or cancel a pointer and press it
// again under the same id from inside the call. Work the recognizer goes on to do after such a call belongs to the
// press that started it, and only while that press is still the one held.
import { describe, expect, it } from 'vitest';
import type { InputEvent } from '../ui/inputEvent';
import { DRAG_THRESHOLD_PX } from '../ui/dragThreshold';
import { createPointerRecognizer, type PointerRecognizer } from './pointerRecognizer';
import type { HeldPress } from './longPressHold';
import type { PointerSample, PressSample } from './samples';
import { fakeClock } from '../pbt.fixture';
import { LONG_PRESS_MS } from './thresholds';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

type Hook = (r: PointerRecognizer) => void;

function harness(handles: string[] = []) {
  const clock = fakeClock();
  const events: InputEvent[] = [];
  const log: string[] = [];
  const holds: (HeldPress | null)[] = [];
  /** Run once, inside the next dispatch of this kind (`'press'` for a press's staged copy). */
  const onDispatch = new Map<string, Hook>();
  let onHoldEnd: Hook | null = null;
  const take = (hook: Hook | null | undefined): void => { hook?.(recognizer); };
  const recognizer: PointerRecognizer = createPointerRecognizer({
    clock,
    sink: {
      dispatch: (ev) => {
        events.push(ev);
        const name = ev.kind === 'pointerdown' && ev.stage === 'press' ? 'press' : ev.kind;
        log.push(name);
        const hook = onDispatch.get(name);
        onDispatch.delete(name);
        take(hook);
        return handles.includes(ev.kind) ? 'handled' : 'unhandled';
      },
      multiTouchInFlight: () => false,
    },
    observer: {
      holdChanged: (pending) => {
        holds.push(pending);
        if (pending) return;
        const hook = onHoldEnd;
        onHoldEnd = null;
        take(hook);
      },
      longPress: (type) => { log.push(`haptic:${type}`); },
    },
  });
  const at = (pointerId: number, x: number): PointerSample => ({ pointerId, clientX: x, clientY: 0, ...MODS });
  const press = (r: PointerRecognizer, pointerId: number, x: number, pointerType: string): void => {
    const s: PressSample = { ...at(pointerId, x), x, y: 0, pointerType };
    r.press(s);
  };
  return {
    recognizer, clock, events, log, holds, at, press,
    down: (pointerId: number, x: number, pointerType: string) => { press(recognizer, pointerId, x, pointerType); },
    inside: (kind: string, hook: Hook) => { onDispatch.set(kind, hook); },
    whenHoldEnds: (hook: Hook) => { onHoldEnd = hook; },
    armed: () => holds.filter((p): p is HeldPress => p !== null),
  };
}

type H = ReturnType<typeof harness>;

/** What a callback may do to the press it was called for: reset everything, or replace it under its own id. */
const takeovers: [string, (h: H, id: number, type: string) => Hook][] = [
  ['a reset', () => (r) => { r.reset(); }],
  ['a cancel and a new press under the same id', (h, id, type) => (r) => {
    r.cancel(id);
    h.press(r, id, 50, type);
  }],
];

describe('a press whose staged copy is taken over', () => {
  it.each(takeovers)('by %s arms no hold for the old press', (_name, takeover) => {
    const h = harness();
    h.inside('press', takeover(h, 1, 'pen'));
    h.down(1, 0, 'touch');
    expect(h.armed().every((p) => p.press.clientX === 50)).toBe(true);
    h.clock.advance(LONG_PRESS_MS);
    expect(h.events.filter((e) => e.kind === 'longpress').every((e) => e.clientX === 50)).toBe(true);
  });

  // A mouse held, so the touch's press has company when it dispatches but not after the reset.
  it('reset beside a held mouse, then pressed with another pointer, leaves only the new press held toward a hold', () => {
    const h = harness();
    h.down(1, 0, 'mouse');
    h.inside('press', (r) => {
      r.reset();
      h.press(r, 3, 50, 'pen');
    });
    h.down(2, 10, 'touch');
    expect(h.armed().map((p) => p.pointerId)).toEqual([3]);
    expect(h.recognizer.heldCount()).toBe(1);
  });
});

describe('a hold whose end the observer hears', () => {
  it('fires nothing when the observer resets', () => {
    const h = harness();
    h.down(1, 0, 'touch');
    h.whenHoldEnds((r) => { r.reset(); });
    h.clock.advance(LONG_PRESS_MS);
    expect(h.log).not.toContain('longpress');
  });

  it('leaves a replacement press under the same id to its own timer', () => {
    const h = harness();
    h.down(1, 0, 'touch');
    h.whenHoldEnds((r) => {
      r.cancel(1);
      h.press(r, 1, 50, 'touch');
    });
    h.clock.advance(LONG_PRESS_MS);
    expect(h.log).not.toContain('longpress');
    h.clock.advance(LONG_PRESS_MS - 1);
    expect(h.log).not.toContain('longpress');
    h.clock.advance(1);
    expect(h.events.find((e) => e.kind === 'longpress')).toMatchObject({ clientX: 50 });
  });
});

describe('a hold taken early', () => {
  it.each(takeovers)('fires nothing when its observer answers with %s', (_name, takeover) => {
    const h = harness();
    h.down(1, 0, 'pen');
    h.whenHoldEnds(takeover(h, 1, 'pen'));
    expect(h.recognizer.takeHold()).toBe(true);
    expect(h.log).not.toContain('longpress');
  });
});

describe('a long-press whose dispatch is taken over', () => {
  it.each(takeovers)('falls back to no contextmenu after %s', (_name, takeover) => {
    const h = harness();
    h.down(1, 0, 'touch');
    h.inside('longpress', takeover(h, 1, 'touch'));
    h.clock.advance(LONG_PRESS_MS);
    expect(h.log).not.toContain('contextmenu');
  });

  it.each(takeovers)('handled, spends nothing after %s', (_name, takeover) => {
    const h = harness(['longpress']);
    h.down(1, 0, 'touch');
    h.inside('longpress', takeover(h, 1, 'touch'));
    h.clock.advance(LONG_PRESS_MS);
    expect(h.log).not.toContain('haptic:touch');
  });

  it('handled after a contextmenu fallback that was taken over, spends nothing', () => {
    const h = harness(['contextmenu']);
    h.down(1, 0, 'touch');
    h.inside('contextmenu', (r) => { r.reset(); });
    h.clock.advance(LONG_PRESS_MS);
    expect(h.log).toContain('contextmenu');
    expect(h.log).not.toContain('haptic:touch');
  });
});

describe('a second finger whose claim is taken over', () => {
  it('opens no multitouch when the held finger\'s hold observer resets', () => {
    const h = harness();
    h.down(1, 0, 'touch');
    h.whenHoldEnds((r) => { r.reset(); });
    h.down(2, 40, 'touch');
    expect(h.log).not.toContain('multitouch');
  });

  it('opens one multitouch when the observer replaces the held finger, from the press that replaced it', () => {
    const h = harness();
    h.down(1, 0, 'touch');
    h.whenHoldEnds((r) => {
      r.cancel(1);
      h.press(r, 1, 10, 'touch');
    });
    h.down(2, 40, 'touch');
    const openings = h.events.filter((e) => e.kind === 'multitouch' && !('end' in e && e.end));
    expect(openings).toHaveLength(1);
    expect(openings[0]).toMatchObject({ fingers: 2, centroid: { x: 25, y: 0 } });
  });
});

describe('a move whose drag is taken over', () => {
  it.each(takeovers)('goes on as an unheld pointer\'s move after %s', (_name, takeover) => {
    const h = harness();
    h.down(1, 0, 'mouse');
    h.inside('pointerdown', takeover(h, 1, 'mouse'));
    h.recognizer.move(h.at(1, DRAG_THRESHOLD_PX));
    expect(h.log.at(-1)).toBe('pointermove');
    const replaced = h.recognizer.positionOf(1);
    expect(replaced === undefined || replaced.x === 50).toBe(true);
  });
});
