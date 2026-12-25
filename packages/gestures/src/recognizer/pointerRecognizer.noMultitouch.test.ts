/** A surface with no multitouch: each finger is a pointer of its own. */
import { describe, expect, it } from 'vitest';
import { fakeClock } from '../pbt.fixture';
import { createPointerRecognizer } from './pointerRecognizer';
import type { PointerSample } from './samples';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

function harness(multitouch: boolean, takes: readonly number[] = []) {
  const clock = fakeClock();
  const log: string[] = [];
  const recognizer = createPointerRecognizer({
    clock,
    multitouch,
    sink: {
      dispatch: (ev) => {
        const id = 'pointerId' in ev ? ` ${String(ev.pointerId)}` : '';
        log.push(ev.kind === 'pointerdown' && ev.stage === 'press' ? `press${id}` : `${ev.kind}${id}`);
        return 'unhandled';
      },
      multiTouchInFlight: () => false,
      pressInFlight: (id) => takes.includes(id),
    },
  });
  const at = (pointerId: number, x: number): PointerSample => ({ pointerId, clientX: x, clientY: 0, ...MODS });
  return {
    recognizer, log, at,
    down: (pointerId: number, x: number) => recognizer.press({ ...at(pointerId, x), x, y: 0, pointerType: 'touch' }),
  };
}

describe('createPointerRecognizer with multitouch: false', () => {
  it("dispatches a second finger's press, and makes no multitouch of the two", () => {
    const h = harness(false, [1, 2]);
    h.down(1, 0);
    h.down(2, 40);
    h.recognizer.move(h.at(1, 10));
    h.recognizer.release(h.at(2, 40));
    h.recognizer.move(h.at(1, 20));
    h.recognizer.release(h.at(1, 20));
    expect(h.log.some((l) => l.startsWith('multitouch'))).toBe(false);
    expect(h.log.filter((l) => l.startsWith('press'))).toHaveLength(2);
    expect(h.log.filter((l) => l.startsWith('pointermove'))).toHaveLength(2);
  });

  it("leaves one finger's drag alone when the other is canceled", () => {
    const h = harness(false, [1, 2]);
    h.down(1, 0);
    h.down(2, 40);
    h.recognizer.cancel(2);
    h.recognizer.move(h.at(1, 10));
    expect(h.log.some((l) => l.startsWith('multitouch'))).toBe(false);
    expect(h.log.filter((l) => l.startsWith('pointermove'))).toHaveLength(1);
  });

  it('withholds the second press and makes a multitouch by default', () => {
    const h = harness(true, [1]);
    h.down(1, 0);
    h.down(2, 40);
    expect(h.log.filter((l) => l.startsWith('press'))).toHaveLength(1);
    expect(h.log.some((l) => l.startsWith('multitouch'))).toBe(true);
  });
});
