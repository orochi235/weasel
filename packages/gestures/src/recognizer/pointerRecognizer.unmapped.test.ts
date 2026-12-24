// A surface a transform flattens maps client points to nothing for a while. Moves there dispatch nothing, but what
// the recognizer measures in client space goes on being measured.
import { describe, expect, it } from 'vitest';
import type { InputEvent } from '../ui/inputEvent';
import { DRAG_THRESHOLD_PX } from '../ui/dragThreshold';
import { createPointerRecognizer } from './pointerRecognizer';
import type { PointerSample } from './samples';
import { fakeClock } from '../pbt.fixture';
import { LONG_PRESS_MS } from './thresholds';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

function harness(opts: { inFlight?: number[] } = {}) {
  const clock = fakeClock();
  const events: InputEvent[] = [];
  const log: string[] = [];
  const flat = { world: false, surface: false };
  const recognizer = createPointerRecognizer({
    clock,
    toWorld: (x, y) => (flat.world ? null : { x, y }),
    toSurface: (p) => (flat.surface ? null : p),
    sink: {
      dispatch: (ev) => {
        events.push(ev);
        log.push(ev.kind === 'pointerdown' && ev.stage === 'press' ? 'press' : ev.kind);
        return 'unhandled';
      },
      multiTouchInFlight: (fingers) => opts.inFlight?.includes(fingers) ?? false,
    },
  });
  const at = (pointerId: number, x: number): PointerSample => ({ pointerId, clientX: x, clientY: 0, ...MODS });
  const down = (pointerId: number, x: number, pointerType = 'mouse'): void => {
    recognizer.press({ ...at(pointerId, x), x, y: 0, pointerType });
  };
  const move = (pointerId: number, x: number): void => { recognizer.move(at(pointerId, x)); };
  const release = (pointerId: number, x: number): void => { recognizer.release(at(pointerId, x)); };
  return { recognizer, clock, events, log, flat, down, move, release };
}

describe('a move where the point maps to nothing', () => {
  it('dispatches nothing, and still updates the held pointer\'s client position', () => {
    const h = harness();
    h.down(1, 0);
    h.flat.world = true;
    h.move(1, 2);
    expect(h.log).toEqual(['press']);
    expect(h.recognizer.positionOf(1)).toEqual({ x: 2, y: 0 });
  });

  it('counts toward a multitouch tap\'s travel, so a finger moved away and back taps no more', () => {
    const h = harness();
    h.down(1, 0, 'touch');
    h.down(2, 40, 'touch');
    h.flat.world = true;
    h.move(1, 25);
    h.move(1, 0);
    h.flat.world = false;
    h.release(1, 0);
    h.release(2, 40);
    expect(h.log).not.toContain('multitouchtap');
  });

  it('crossing the drag threshold and coming back, leaves the release to click nothing', () => {
    const h = harness();
    h.down(1, 0);
    h.flat.world = true;
    h.move(1, DRAG_THRESHOLD_PX);
    h.move(1, 0);
    h.flat.world = false;
    h.release(1, 0);
    expect(h.log).toEqual(['press', 'pointerup']);
  });

  it('crossing the drag threshold opens the drag at the next move that maps, wherever that is', () => {
    const h = harness();
    h.down(1, 0);
    h.flat.world = true;
    h.move(1, DRAG_THRESHOLD_PX);
    h.flat.world = false;
    h.move(1, 0);
    h.release(1, 0);
    expect(h.log).toEqual(['press', 'pointerdown', 'pointermove', 'pointerup']);
  });

  it('crossing the drag threshold abandons the long-press', () => {
    const h = harness();
    h.down(1, 0, 'touch');
    h.flat.world = true;
    h.move(1, DRAG_THRESHOLD_PX);
    h.move(1, 0);
    h.clock.advance(LONG_PRESS_MS);
    expect(h.clock.pending()).toBe(0);
    expect(h.log).not.toContain('longpress');
  });

  it('crossing the drag threshold with a secondary press opens no context menu on release', () => {
    const h = harness();
    h.recognizer.press({ pointerId: 1, clientX: 0, clientY: 0, ...MODS, x: 0, y: 0, pointerType: 'mouse', pointerButton: 'secondary' });
    h.flat.world = true;
    h.move(1, DRAG_THRESHOLD_PX);
    h.move(1, 0);
    h.flat.world = false;
    h.release(1, 0);
    expect(h.log).toEqual(['pointerup']);
  });
});

describe('a hand whose centroid maps to nothing when it forms', () => {
  const openings = (events: readonly InputEvent[]) => events.filter((e) => e.kind === 'multitouch' && !('end' in e && e.end));

  it('opens its gesture at the first move where it maps, and only then', () => {
    const h = harness();
    h.flat.surface = true;
    h.down(1, 0, 'touch');
    h.down(2, 40, 'touch');
    h.move(1, 2);
    expect(openings(h.events)).toEqual([]);
    h.flat.surface = false;
    h.move(1, 4);
    expect(openings(h.events)).toEqual([expect.objectContaining({ fingers: 2, centroid: { x: 22, y: 0 } })]);
    expect(h.log.slice(-2)).toEqual(['multitouch', 'pointermove']);
    // Dispatched once, the opening is the sink's to take up: nothing in flight, nothing more is offered.
    h.move(1, 6);
    expect(openings(h.events)).toHaveLength(1);
  });

  it.each([
    ['lifted', (h: ReturnType<typeof harness>) => { h.release(3, 80); }],
    ['canceled', (h: ReturnType<typeof harness>) => { h.recognizer.cancel(3); }],
  ])('left by a third finger %s, opens the two still down at the first move where they map', (_name, leave) => {
    const h = harness();
    h.down(1, 0, 'touch');
    h.down(2, 40, 'touch');
    h.down(3, 80, 'touch');
    h.flat.surface = true;
    leave(h);
    expect(openings(h.events).map((e) => e.kind === 'multitouch' && e.fingers)).toEqual([2, 3]);
    h.flat.surface = false;
    h.move(1, 2);
    expect(openings(h.events).at(-1)).toMatchObject({ fingers: 2, centroid: { x: 21, y: 0 } });
  });

  it('owes nothing once the hand drops below two fingers', () => {
    const h = harness();
    h.flat.surface = true;
    h.down(1, 0, 'touch');
    h.down(2, 40, 'touch');
    h.release(2, 40);
    h.flat.surface = false;
    h.down(3, 60, 'pen');
    h.move(1, 2);
    expect(openings(h.events)).toEqual([]);
  });
});
