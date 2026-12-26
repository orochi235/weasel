import { afterEach, describe, expect, it, vi } from 'vitest';
import { addCarrySurface, startCarry, type Carry, type CarryCallbacks, type CarryStage } from './carry';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

/** A surface covering the whole viewport, logging what it hears. */
function surface(): CarryStage[] {
  const el = document.createElement('div');
  el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1000, bottom: 1000, x: 0, y: 0, width: 1000, height: 1000, toJSON: () => ({}) });
  document.body.append(el);
  const heard: CarryStage[] = [];
  const off = addCarrySurface({ element: el, receive: (stage) => { heard.push(stage); return 'handled'; } });
  cleanups.push(() => { off(); el.remove(); });
  return heard;
}

const move = (buttons: number) =>
  new PointerEvent('pointermove', { pointerId: 3, bubbles: true, buttons, clientX: 50, clientY: 50 });

describe('startCarry', () => {
  it('comes over no surface, and drops nothing, for a release within its slop', () => {
    const heard = surface();
    const origin = document.createElement('button');
    document.body.append(origin);
    cleanups.push(() => origin.remove());
    const onEnd = vi.fn();
    const at = (type: string, x: number) => new PointerEvent(type, { pointerId: 3, bubbles: true, buttons: 1, clientX: x, clientY: 40 });
    startCarry(origin, at('pointerdown', 40), { type: 't', value: 1 }, { onEnd }, { slop: 5 });
    document.dispatchEvent(at('pointermove', 42));
    document.dispatchEvent(at('pointerup', 43));
    expect(heard).toEqual([]);
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ taken: false }));
    startCarry(origin, at('pointerdown', 40), { type: 't', value: 1 }, {}, { slop: 5 });
    document.dispatchEvent(at('pointermove', 42));
    document.dispatchEvent(at('pointermove', 50));
    document.dispatchEvent(at('pointerup', 50));
    expect(heard).toEqual(['enter', 'move', 'drop']);
  });

  it('captures the press only once it passes its slop, so a click let go off the origin is not retargeted', () => {
    const origin = document.createElement('button');
    document.body.append(origin);
    cleanups.push(() => origin.remove());
    const capture = vi.fn();
    origin.setPointerCapture = capture;
    const at = (type: string, x: number) => new PointerEvent(type, { pointerId: 3, bubbles: true, buttons: 1, clientX: x, clientY: 40 });
    startCarry(origin, at('pointerdown', 40), { type: 't', value: 1 }, {}, { slop: 5 });
    document.dispatchEvent(at('pointermove', 42));
    expect(capture).not.toHaveBeenCalled();
    document.dispatchEvent(at('pointermove', 50));
    expect(capture).toHaveBeenCalledWith(3);
    document.dispatchEvent(at('pointerup', 50));
    capture.mockClear();
    // With no slop the carry is a drag from the press.
    startCarry(origin, at('pointerdown', 40), { type: 't', value: 1 });
    expect(capture).toHaveBeenCalledWith(3);
    document.dispatchEvent(at('pointerup', 40));
  });

  it('cancels on a window blur', () => {
    surface();
    const origin = document.createElement('button');
    document.body.append(origin);
    cleanups.push(() => origin.remove());
    const onCancel = vi.fn();
    startCarry(origin, new PointerEvent('pointerdown', { pointerId: 3, buttons: 1 }), { type: 't', value: 1 }, { onCancel });
    window.dispatchEvent(new Event('blur'));
    expect(onCancel).toHaveBeenCalledWith('blur');
  });

  it('drops nothing on a release the document never saw, and reports a cancel', () => {
    const heard = surface();
    const origin = document.createElement('button');
    document.body.append(origin);
    cleanups.push(() => origin.remove());
    const onEnd = vi.fn();
    const onCancel = vi.fn();
    startCarry(origin, new PointerEvent('pointerdown', { pointerId: 3, buttons: 1, clientX: 40, clientY: 40 }), { type: 't', value: 1 }, { onEnd, onCancel });
    document.dispatchEvent(move(1));
    document.dispatchEvent(move(0));
    expect(heard).toEqual(['enter', 'leave']);
    expect(onEnd).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledWith('missedrelease');
  });

  it('drops nothing past the window edge, where the page hit-tests nothing, over a surface that runs past it', () => {
    const heard = surface();
    document.elementFromPoint = (x: number, y: number) => (x >= 0 && y >= 0 && x < 100 && y < 100 ? document.body : null);
    const origin = document.createElement('button');
    document.body.append(origin);
    cleanups.push(() => { origin.remove(); delete (document as { elementFromPoint?: unknown }).elementFromPoint; });
    const onEnd = vi.fn();
    startCarry(origin, new PointerEvent('pointerdown', { pointerId: 3, buttons: 1, clientX: 40, clientY: 40 }), { type: 't', value: 1 }, { onEnd });
    document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, bubbles: true, buttons: 1, clientX: 500, clientY: 50 }));
    document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, bubbles: true, clientX: 500, clientY: 50 }));
    expect(heard).not.toContain('drop');
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('carries over a surface inside a shadow root, which the document hit-tests as the host', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const el = document.createElement('div');
    el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1000, bottom: 1000, x: 0, y: 0, width: 1000, height: 1000, toJSON: () => ({}) });
    shadow.append(el);
    document.elementFromPoint = () => host;
    (shadow as { elementFromPoint?: unknown }).elementFromPoint = () => el;
    const heard: CarryStage[] = [];
    const off = addCarrySurface({ element: el, receive: (stage) => { heard.push(stage); return 'handled'; } });
    const origin = document.createElement('button');
    document.body.append(origin);
    cleanups.push(() => { off(); host.remove(); origin.remove(); delete (document as { elementFromPoint?: unknown }).elementFromPoint; });
    const carry = startCarry(origin, new PointerEvent('pointerdown', { pointerId: 3, buttons: 1, clientX: 40, clientY: 40 }), { type: 't', value: 1 });
    cleanups.push(() => carry.cancel());
    document.dispatchEvent(move(1));
    expect(heard).toEqual(['enter']);
  });
  it('carries over a surface in a shadow root inside another surface, whichever registered first', () => {
    const full = () => ({ left: 0, top: 0, right: 1000, bottom: 1000, x: 0, y: 0, width: 1000, height: 1000, toJSON: () => ({}) });
    const outer = document.createElement('div');
    outer.getBoundingClientRect = full;
    const host = document.createElement('div');
    outer.append(host);
    document.body.append(outer);
    const shadow = host.attachShadow({ mode: 'open' });
    const inner = document.createElement('div');
    inner.getBoundingClientRect = full;
    shadow.append(inner);
    document.elementFromPoint = () => host;
    (shadow as { elementFromPoint?: unknown }).elementFromPoint = () => inner;
    const heard: string[] = [];
    const offInner = addCarrySurface({ element: inner, receive: (stage) => { heard.push(`inner ${stage}`); return 'handled'; } });
    const offOuter = addCarrySurface({ element: outer, receive: (stage) => { heard.push(`outer ${stage}`); return 'handled'; } });
    const origin = document.createElement('button');
    document.body.append(origin);
    cleanups.push(() => { offInner(); offOuter(); outer.remove(); origin.remove(); delete (document as { elementFromPoint?: unknown }).elementFromPoint; });
    const carry = startCarry(origin, new PointerEvent('pointerdown', { pointerId: 3, buttons: 1, clientX: 40, clientY: 40 }), { type: 't', value: 1 });
    cleanups.push(() => carry.cancel());
    document.dispatchEvent(move(1));
    expect(heard).toEqual(['inner enter']);
  });

  it('carries over a surface in a shadow root while the pointer is over light content slotted into it', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const list = shadow.appendChild(document.createElement('div'));
    list.getBoundingClientRect = rect(0, 1000);
    list.append(document.createElement('slot'));
    const item = host.appendChild(document.createElement('div'));
    (shadow as { elementFromPoint?: unknown }).elementFromPoint = () => item;
    const heard = listen(list);
    cleanups.push(() => host.remove());
    carryFrom(40);
    document.dispatchEvent(move(1));
    expect(heard).toEqual(['enter']);
  });

  it('carries over a surface while the pointer is over a child overflowing its box', () => {
    const el = document.body.appendChild(document.createElement('div'));
    el.getBoundingClientRect = rect(0, 100);
    const child = el.appendChild(document.createElement('div'));
    document.elementFromPoint = () => child;
    const heard = listen(el);
    cleanups.push(() => { el.remove(); delete (document as { elementFromPoint?: unknown }).elementFromPoint; });
    carryFrom(40);
    document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, bubbles: true, buttons: 1, clientX: 110, clientY: 50 }));
    expect(heard).toEqual(['enter']);
  });

  it('never carries over a surface in another document, whose client points are not this one\'s', () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    const el = doc.body.appendChild(doc.createElement('div'));
    el.getBoundingClientRect = rect(0, 1000);
    (doc as { elementFromPoint?: unknown }).elementFromPoint = () => el;
    const heard = listen(el);
    cleanups.push(() => frame.remove());
    carryFrom(40);
    document.dispatchEvent(move(1));
    expect(heard).toEqual([]);
  });

  it('tells the source of no move after a surface canceled the carry from inside it', () => {
    const el = document.body.appendChild(document.createElement('div'));
    el.getBoundingClientRect = rect(0, 1000);
    let carry: Carry | null = null;
    const off = addCarrySurface({ element: el, receive: () => { carry?.cancel(); return 'handled'; } });
    cleanups.push(() => { off(); el.remove(); });
    const onMove = vi.fn();
    const onCancel = vi.fn();
    carry = carryFrom(40, { onMove, onCancel });
    document.dispatchEvent(move(1));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('enters no surface after the one it left canceled the carry', () => {
    const left = document.body.appendChild(document.createElement('div'));
    left.getBoundingClientRect = rect(0, 100);
    const right = document.body.appendChild(document.createElement('div'));
    right.getBoundingClientRect = rect(100, 1000);
    let carry: Carry | null = null;
    const offLeft = addCarrySurface({ element: left, receive: (stage) => { if (stage === 'leave') carry?.cancel(); return 'handled'; } });
    const heard = listen(right);
    cleanups.push(() => { offLeft(); left.remove(); right.remove(); });
    carry = carryFrom(40);
    document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, bubbles: true, buttons: 1, clientX: 50, clientY: 50 }));
    document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, bubbles: true, buttons: 1, clientX: 500, clientY: 50 }));
    expect(carry.active).toBe(false);
    expect(heard).toEqual([]);
  });

  it('tells the source of a cancel or a release when the surface under it throws', () => {
    const el = document.body.appendChild(document.createElement('div'));
    el.getBoundingClientRect = rect(0, 1000);
    const off = addCarrySurface({ element: el, receive: (stage) => { if (stage !== 'enter') throw new Error(stage); return 'handled'; } });
    cleanups.push(() => { off(); el.remove(); });
    const quiet = (e: Event) => e.preventDefault();
    window.addEventListener('error', quiet);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onCancel = vi.fn();
    const carry = carryFrom(40, { onCancel });
    document.dispatchEvent(move(1));
    window.dispatchEvent(new Event('blur'));
    const onEnd = vi.fn();
    carryFrom(40, { onEnd });
    document.dispatchEvent(move(1));
    document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, bubbles: true, clientX: 50, clientY: 50 }));
    window.removeEventListener('error', quiet);
    logged.mockRestore();
    expect(onCancel).toHaveBeenCalledWith('blur');
    expect(carry.active).toBe(false);
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ taken: false }));
  });

  it('enters no surface the one it left removed', () => {
    const left = document.body.appendChild(document.createElement('div'));
    left.getBoundingClientRect = rect(0, 100);
    const right = document.body.appendChild(document.createElement('div'));
    right.getBoundingClientRect = rect(100, 1000);
    const heard: CarryStage[] = [];
    const offRight = addCarrySurface({ element: right, receive: (stage) => { heard.push(stage); return 'handled'; } });
    const offLeft = addCarrySurface({ element: left, receive: (stage) => { if (stage === 'leave') offRight(); return 'handled'; } });
    cleanups.push(() => { offLeft(); offRight(); left.remove(); right.remove(); });
    const onEnd = vi.fn();
    carryFrom(40, { onEnd });
    document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, bubbles: true, buttons: 1, clientX: 50, clientY: 50 }));
    document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, bubbles: true, buttons: 1, clientX: 500, clientY: 50 }));
    document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, bubbles: true, clientX: 500, clientY: 50 }));
    expect(heard).toEqual([]);
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ taken: false }));
  });
});

/** A rect from `left` to `right`, and 0 to 1000 down. */
function rect(left: number, right: number): () => DOMRect {
  return () => ({ left, top: 0, right, bottom: 1000, x: left, y: 0, width: right - left, height: 1000, toJSON: () => ({}) });
}

/** Register `el` as a surface, logging what it hears. */
function listen(el: Element): CarryStage[] {
  const heard: CarryStage[] = [];
  const off = addCarrySurface({ element: el, receive: (stage) => { heard.push(stage); return 'handled'; } });
  cleanups.push(off);
  return heard;
}

/** A carry pressed at (`x`, 40) on a button in the document, canceled after the test. */
function carryFrom(x: number, cb?: CarryCallbacks): Carry {
  const origin = document.body.appendChild(document.createElement('button'));
  const carry = startCarry(origin, new PointerEvent('pointerdown', { pointerId: 3, buttons: 1, clientX: x, clientY: 40 }), { type: 't', value: 1 }, cb);
  cleanups.push(() => { carry.cancel(); origin.remove(); });
  return carry;
}
