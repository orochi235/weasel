// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { onPointerEnd } from './pointerEnd';

afterEach(() => { document.body.replaceChildren(); });

/** Press a new element in `doc` with pointer `pointerId`, and the event it was pressed with. */
function press(pointerId: number, doc: Document = document): PointerEvent {
  const el = doc.body.appendChild(doc.createElement('div'));
  const down = new PointerEvent('pointerdown', { pointerId, bubbles: true });
  el.dispatchEvent(down);
  return down;
}
const lift = (type: string, pointerId: number, at: EventTarget = document.body): PointerEvent => {
  const e = new PointerEvent(type, { pointerId, bubbles: true });
  at.dispatchEvent(e);
  return e;
};

describe('onPointerEnd', () => {
  it.each(['pointerup', 'pointercancel'])('calls `end` once with the %s of the pressing pointer', (type) => {
    const end = vi.fn();
    onPointerEnd(press(3), end);
    const e = lift(type, 3);
    lift('pointerup', 3);
    lift('pointercancel', 3);
    expect(end.mock.calls).toEqual([[e]]);
  });

  it('leaves the first press live when a second pointer is released', () => {
    const first = vi.fn();
    const second = vi.fn();
    onPointerEnd(press(1), first);
    onPointerEnd(press(2), second);
    lift('pointerup', 2);
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    lift('pointerup', 1);
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('hears nothing once stopped', () => {
    const end = vi.fn();
    onPointerEnd(press(3), end)();
    lift('pointerup', 3);
    expect(end).not.toHaveBeenCalled();
  });

  it('hears a release that stops before it bubbles, and one off an element since removed', () => {
    const end = vi.fn();
    const down = press(3);
    onPointerEnd(down, end);
    (down.target as Element).remove();
    const other = document.body.appendChild(document.createElement('div'));
    other.addEventListener('pointerup', (e) => { e.stopPropagation(); });
    lift('pointerup', 3, other);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it('ends on a release the document never saw: a buttonless move, a new press, or the window losing focus', () => {
    const pressWithButton = (): PointerEvent => {
      const el = document.body.appendChild(document.createElement('div'));
      const down = new PointerEvent('pointerdown', { pointerId: 3, buttons: 1, bubbles: true });
      el.dispatchEvent(down);
      return down;
    };
    const moved = vi.fn();
    onPointerEnd(pressWithButton(), moved);
    lift('pointermove', 4);
    lift('pointermove', 3);
    expect(moved).toHaveBeenCalledTimes(1);

    const pressed = vi.fn();
    onPointerEnd(press(3), pressed);
    lift('pointermove', 3);
    expect(pressed).not.toHaveBeenCalled();
    const again = lift('pointerdown', 3);
    expect(pressed.mock.calls).toEqual([[again]]);

    const blurred = vi.fn();
    onPointerEnd(pressWithButton(), blurred);
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('blur'));
    lift('pointerup', 3);
    expect(blurred.mock.calls).toEqual([[undefined]]);
  });

  it.each(['document', 'window'])("hears a frame's document for a press dispatched on its %s", (on) => {
    const doc = document.body.appendChild(document.createElement('iframe')).contentDocument!;
    const down = new PointerEvent('pointerdown', { pointerId: 3, bubbles: true });
    (on === 'document' ? doc : doc.defaultView!).dispatchEvent(down);
    const end = vi.fn();
    onPointerEnd(down, end);
    lift('pointerup', 3, doc.body);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it('ends when the pressing button comes up while another stays down, which the browser reports as a move', () => {
    const el = document.body.appendChild(document.createElement('div'));
    const down = new PointerEvent('pointerdown', { pointerId: 3, button: 0, buttons: 1, bubbles: true });
    el.dispatchEvent(down);
    const end = vi.fn();
    onPointerEnd(down, end);
    const chord = (button: number, buttons: number) =>
      document.body.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, button, buttons, bubbles: true }));
    chord(2, 3);
    expect(end).not.toHaveBeenCalled();
    chord(0, 2);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it("hears the pressed element's own document, in a popout", () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    const end = vi.fn();
    onPointerEnd(press(3, doc), end);
    lift('pointerup', 3);
    expect(end).not.toHaveBeenCalled();
    lift('pointerup', 3, doc.body);
    expect(end).toHaveBeenCalledTimes(1);
  });
});
