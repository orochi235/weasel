import { afterEach, describe, expect, it } from 'vitest';
import { heldPointers, type HeldPointers } from './heldPointers';

const readers: HeldPointers[] = [];
function read(element: Element): HeldPointers {
  const r = heldPointers(element);
  readers.push(r);
  return r;
}
function mount(): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
}
const send = (target: EventTarget, type: string, init: PointerEventInit = {}): void => {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, ...init }));
};

afterEach(() => {
  for (const r of readers.splice(0)) r.release();
  document.body.replaceChildren();
});

describe('heldPointers', () => {
  it('counts a press on the element until its release, wherever that lands', () => {
    const el = mount();
    const held = read(el);
    expect(held.count()).toBe(0);
    send(el, 'pointerdown');
    expect(held.count()).toBe(1);
    send(document.body, 'pointerup');
    expect(held.count()).toBe(0);
  });

  it('says which pointers it holds', () => {
    const el = mount();
    const held = read(el);
    send(el, 'pointerdown', { pointerId: 3 });
    expect(held.has(3)).toBe(true);
    expect(held.has(1)).toBe(false);
    send(document.body, 'pointerup', { pointerId: 3 });
    expect(held.has(3)).toBe(false);
  });

  it('counts a press with any button, and one inside a child', () => {
    const el = mount();
    const child = el.appendChild(document.createElement('button'));
    const held = read(el);
    send(child, 'pointerdown', { button: 2, buttons: 2 });
    expect(held.count()).toBe(1);
  });

  it('keeps counting while one of two pointers is still down', () => {
    const el = mount();
    const held = read(el);
    send(el, 'pointerdown', { pointerId: 1 });
    send(el, 'pointerdown', { pointerId: 2 });
    send(el, 'pointerup', { pointerId: 1 });
    expect(held.count()).toBe(1);
    send(el, 'pointercancel', { pointerId: 2 });
    expect(held.count()).toBe(0);
  });

  it('ignores a press that began outside the element', () => {
    const el = mount();
    const held = read(el);
    send(document.body, 'pointerdown');
    expect(held.count()).toBe(0);
  });

  it('reads a move with no button held as the release it never saw', () => {
    const el = mount();
    const held = read(el);
    send(el, 'pointerdown', { buttons: 1 });
    send(document.body, 'pointermove', { buttons: 1 });
    expect(held.count()).toBe(1);
    send(document.body, 'pointermove', { buttons: 0 });
    expect(held.count()).toBe(0);
  });

  it('does not read a missed release out of a press that reported no buttons', () => {
    const el = mount();
    const held = read(el);
    send(el, 'pointerdown');
    send(el, 'pointermove');
    expect(held.count()).toBe(1);
  });

  it('drops every hold when the window loses focus', () => {
    const el = mount();
    const held = read(el);
    send(el, 'pointerdown');
    window.dispatchEvent(new Event('blur'));
    expect(held.count()).toBe(0);
  });

  it('gives every reader of an element the same answer, until the last lets go', () => {
    const el = mount();
    const a = read(el);
    const b = read(el);
    send(el, 'pointerdown');
    expect([a.count(), b.count()]).toEqual([1, 1]);
    a.release();
    send(el, 'pointerup');
    expect(b.count()).toBe(0);
    b.release();
    send(el, 'pointerdown');
    expect(b.count()).toBe(0);
  });

  it('holds nothing once the last reader lets go during a press', () => {
    const el = mount();
    const held = read(el);
    send(el, 'pointerdown', { pointerId: 4 });
    held.release();
    send(document.body, 'pointerup', { pointerId: 4 });
    expect([held.count(), held.has(4)]).toEqual([0, false]);
  });
});

describe('heldPointers, for an element moved to another document', () => {
  it('reads the releases of a press made after the move from the new document', () => {
    const el = mount();
    const held = read(el);
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.body.appendChild(el);
    send(el, 'pointerdown');
    expect(held.count()).toBe(1);
    send(doc.body, 'pointerup');
    expect(held.count()).toBe(0);
  });

  it('drops a press made before the move, at the next press or move on the element there', () => {
    for (const next of ['pointerdown', 'pointermove'] as const) {
      const el = mount();
      const held = read(el);
      const seen: number[] = [];
      held.subscribe(() => seen.push(held.count()));
      send(el, 'pointerdown', { pointerId: 7 });
      const frame = document.body.appendChild(document.createElement('iframe'));
      const doc = frame.contentDocument!;
      doc.body.appendChild(el);
      send(el, next, { pointerId: 2 });
      expect(held.has(7)).toBe(false);
      send(doc.body, 'pointerup', { pointerId: 2 });
      expect(held.count()).toBe(0);
      expect(seen).toEqual(next === 'pointerdown' ? [1, 0, 1, 0] : [1, 0]);
    }
  });
});

describe('heldPointers settle', () => {
  it('drops a hold for an event the element has not heard: a buttonless move, or any once it is in another document', () => {
    const el = mount();
    const held = read(el);
    send(el, 'pointerdown', { pointerId: 3, buttons: 1 });
    held.settle(new PointerEvent('pointermove', { pointerId: 3, buttons: 1 }));
    expect(held.has(3)).toBe(true);
    held.settle(new PointerEvent('pointermove', { pointerId: 3, buttons: 0 }));
    expect(held.has(3)).toBe(false);

    send(el, 'pointerdown', { pointerId: 3, buttons: 1 });
    document.body.appendChild(document.createElement('iframe')).contentDocument!.body.appendChild(el);
    held.settle(new PointerEvent('pointermove', { pointerId: 3, buttons: 1 }));
    expect(held.has(3)).toBe(false);
  });
});

describe('heldPointers subscribe', () => {
  it('reports each change of count, and stops once unsubscribed or released', () => {
    const el = mount();
    const held = read(el);
    const seen: number[] = [];
    const off = held.subscribe(() => seen.push(held.count()));
    send(el, 'pointerdown');
    send(el, 'pointerdown', { pointerId: 2 });
    send(document.body, 'pointerup');
    expect(seen).toEqual([1, 2, 1]);
    off();
    send(document.body, 'pointerup', { pointerId: 2 });
    expect(seen).toEqual([1, 2, 1]);

    const other = read(el);
    const later: number[] = [];
    other.subscribe(() => later.push(other.count()));
    other.release();
    send(el, 'pointerdown');
    expect(later).toEqual([]);
  });

  it('ends a press whose button comes up while another stays down, which the browser reports as a move', () => {
    const el = mount();
    const held = read(el);
    send(el, 'pointerdown', { button: 0, buttons: 1 });
    send(document, 'pointermove', { button: 2, buttons: 3 });
    expect(held.count()).toBe(1);
    send(document, 'pointermove', { button: 0, buttons: 2 });
    expect(held.count()).toBe(0);
  });

  it('reports a release read from a move with nothing held, and a window blur', () => {
    const el = mount();
    const held = read(el);
    const seen: number[] = [];
    held.subscribe(() => seen.push(held.count()));
    send(el, 'pointerdown', { buttons: 1 });
    send(document, 'pointermove', { buttons: 0 });
    send(el, 'pointerdown', { buttons: 1 });
    window.dispatchEvent(new Event('blur'));
    expect(seen).toEqual([1, 0, 1, 0]);
  });
});
