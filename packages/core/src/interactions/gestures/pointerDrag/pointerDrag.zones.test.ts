import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useHandleDrag } from '@weasel-js/routing/react';
import { useDragHandle, useDropZone, type DragPayload, type DropZoneOptions } from './pointerDrag';

beforeAll(() => {
  if (!('elementFromPoint' in document)) {
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, writable: true, value: () => null });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

function firePointer(type: string, clientX: number, clientY: number) {
  const ev = new Event(type) as PointerEvent;
  Object.assign(ev, { clientX, clientY, pointerId: 1, pointerType: 'mouse', button: 0 });
  document.dispatchEvent(ev);
}

function zone(el: HTMLElement, opts: DropZoneOptions) {
  const { result } = renderHook(() => useDropZone<HTMLElement>(opts));
  result.current(el);
  return () => result.current(null);
}

function press(handle: { onPointerDown: (e: React.PointerEvent<HTMLElement>) => void }, source: HTMLElement, target: Element = source) {
  handle.onPointerDown({
    pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0, currentTarget: source, target,
  } as unknown as React.PointerEvent<HTMLElement>);
}

/** Press `source`, drag past the threshold, and release at the point `under` answers for. */
function dragOnto(source: HTMLElement, under: Element, payload: DragPayload = { kind: 'item', ids: ['a'] }) {
  vi.spyOn(document, 'elementFromPoint').mockReturnValue(under);
  const { result } = renderHook(() => useDragHandle(() => payload));
  press(result.current, source);
  firePointer('pointermove', 30, 0);
  firePointer('pointermove', 40, 0);
  firePointer('pointerup', 40, 0);
}

describe('useDropZone resolution', () => {
  it('drops into the innermost zone under the pointer, whichever registered first', () => {
    document.body.innerHTML = '<div id="outer"><div id="inner"><span id="leaf"></span></div></div><div id="src"></div>';
    const outerDrop = vi.fn();
    const innerDrop = vi.fn();
    zone(document.getElementById('outer')!, { accepts: () => true, onDrop: outerDrop });
    zone(document.getElementById('inner')!, { accepts: () => true, onDrop: innerDrop });
    dragOnto(document.getElementById('src')!, document.getElementById('leaf')!);
    expect(innerDrop).toHaveBeenCalledTimes(1);
    expect(outerDrop).not.toHaveBeenCalled();
  });

  it('falls back to the enclosing zone when the inner one refuses the kind', () => {
    document.body.innerHTML = '<div id="outer"><div id="inner"></div></div><div id="src"></div>';
    const outerDrop = vi.fn();
    zone(document.getElementById('inner')!, { accepts: () => false, onDrop: vi.fn() });
    zone(document.getElementById('outer')!, { accepts: () => true, onDrop: outerDrop });
    dragOnto(document.getElementById('src')!, document.getElementById('inner')!);
    expect(outerDrop).toHaveBeenCalledTimes(1);
  });

  it('falls back to the enclosing zone when an accepts unregisters the inner ones', () => {
    document.body.innerHTML = '<div id="outer"><div id="inner"></div></div><div id="src"></div>';
    const inner = document.getElementById('inner')!;
    const outerDrop = vi.fn();
    const innerDrop = vi.fn();
    const detach: (() => void)[] = [];
    const leave = () => { for (const d of detach) d(); return true; };
    detach.push(zone(inner, { accepts: () => true, onDrop: innerDrop }));
    const detachOuter = zone(document.getElementById('outer')!, { accepts: () => true, onDrop: outerDrop });
    detach.push(zone(inner, { accepts: leave, onDrop: innerDrop }));
    dragOnto(document.getElementById('src')!, inner);
    expect(innerDrop).not.toHaveBeenCalled();
    expect(outerDrop).toHaveBeenCalledOnce();
    detachOuter();
  });

  it('a zone whose accepts throws is passed over, and the next drag still starts', () => {
    document.body.innerHTML = '<div id="bad"></div><div id="good"></div><div id="src"></div>';
    vi.spyOn(console, 'error').mockImplementation(() => {});
    zone(document.getElementById('bad')!, { accepts: () => { throw new Error('boom'); }, onDrop: vi.fn() });
    const goodDrop = vi.fn();
    zone(document.getElementById('good')!, { accepts: () => true, onDrop: goodDrop });
    const src = document.getElementById('src')!;
    expect(() => dragOnto(src, document.getElementById('bad')!)).not.toThrow();
    vi.mocked(document.elementFromPoint).mockRestore();
    dragOnto(src, document.getElementById('good')!);
    expect(goodDrop).toHaveBeenCalledTimes(1);
  });
});

describe('useDragHandle press', () => {
  it('reads the getPayload of the latest render when the threshold is crossed', () => {
    document.body.innerHTML = '<div id="src"></div>';
    const first = vi.fn(() => ({ kind: 'item', ids: ['old'] }));
    const second = vi.fn(() => ({ kind: 'item', ids: ['new'] }));
    const { result, rerender } = renderHook(({ get }) => useDragHandle(get), { initialProps: { get: first } });
    press(result.current, document.getElementById('src')!);
    rerender({ get: second });
    firePointer('pointermove', 30, 0);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    firePointer('pointerup', 30, 0);
  });

  it('does not start a drag from a press on an SVG icon inside a button', () => {
    document.body.innerHTML = '<div id="src"><button><svg><path id="icon"></path></svg></button></div>';
    const getPayload = vi.fn(() => ({ kind: 'item', ids: ['a'] }));
    const { result } = renderHook(() => useDragHandle(getPayload));
    press(result.current, document.getElementById('src')!, document.getElementById('icon')!);
    firePointer('pointermove', 100, 0);
    expect(getPayload).not.toHaveBeenCalled();
    firePointer('pointerup', 100, 0);
  });
});

it("stops the browser's own drag of an image in the source, only while the press is held", () => {
  document.body.innerHTML = '<a id="src" href="#x"><img alt=""></a>';
  const source = document.getElementById('src')!;
  const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
  const allowed = () => source.firstChild!.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }));
  press(result.current, source);
  expect(allowed()).toBe(false);
  firePointer('pointerup', 0, 0);
  expect(allowed()).toBe(true);
});

describe('the default drag ghost', () => {
  it('carries none of its source tree\'s ids', () => {
    document.body.innerHTML = '<div id="src"><label id="lbl">row</label></div>';
    const { result } = renderHook(() => useDragHandle(() => ({ kind: 'row', ids: ['a'] })));
    press(result.current, document.getElementById('src')!);
    firePointer('pointermove', 100, 60);
    expect(document.querySelectorAll('#src')).toHaveLength(1);
    expect(document.querySelectorAll('#lbl')).toHaveLength(1);
    firePointer('pointerup', 100, 60);
  });

  it("is sized in its seat's own px, so a seat drawn at twice its size shows it at the source's size", () => {
    document.body.innerHTML = '<div id="host" data-wzl-theme="x"><div id="src">row</div></div>';
    const host = document.getElementById('host')!;
    // jsdom lays nothing out: draw the seat's fixed boxes as a containing block at twice their size would.
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const style = (this as HTMLElement).style;
      if (style?.position !== 'fixed') return real.call(this);
      return DOMRect.fromRect({ x: parseFloat(style.left) * 2, y: parseFloat(style.top) * 2 });
    });
    const src = document.getElementById('src')!;
    src.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 80, height: 20 });
    const { result } = renderHook(() => useDragHandle(() => ({ kind: 'row', ids: ['a'] })));
    press(result.current, src);
    firePointer('pointermove', 100, 60);
    const ghost = host.lastElementChild as HTMLElement;
    expect(ghost.style.boxSizing).toBe('border-box');
    expect(ghost.style.width).toBe('40px');
    expect(ghost.style.height).toBe('10px');
    firePointer('pointerup', 100, 60);
  });
});

describe('useDragHandle in another document', () => {
  it('resolves zones in the source document, not the global one', () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.body.innerHTML = '<div id="zone"></div><div id="src"></div>';
    const onDrop = vi.fn();
    zone(doc.getElementById('zone')!, { accepts: () => true, onDrop });
    Object.defineProperty(doc, 'elementFromPoint', { configurable: true, value: () => doc.getElementById('zone') });
    vi.spyOn(document, 'elementFromPoint').mockReturnValue(null);
    const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
    press(result.current, doc.getElementById('src')!);
    for (const [type, x] of [['pointermove', 30], ['pointermove', 40], ['pointerup', 40]] as const) {
      const ev = new Event(type) as PointerEvent;
      Object.assign(ev, { clientX: x, clientY: 0, pointerId: 1, pointerType: 'mouse', button: 0 });
      doc.dispatchEvent(ev);
    }
    expect(onDrop).toHaveBeenCalledOnce();
  });
});

describe('useDragHandle in another document, pressed on a control', () => {
  it('leaves the press to the control', () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.body.innerHTML = '<div id="src"><button id="b">x</button></div>';
    Object.defineProperty(doc, 'elementFromPoint', { configurable: true, value: () => null });
    const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
    press(result.current, doc.getElementById('src')!, doc.getElementById('b')!);
    for (const x of [30, 40]) {
      const ev = new Event('pointermove') as PointerEvent;
      Object.assign(ev, { clientX: x, clientY: 0, pointerId: 1, pointerType: 'mouse', button: 0 });
      doc.dispatchEvent(ev);
    }
    const ghosts = [...doc.querySelectorAll('*'), ...document.querySelectorAll('*')]
      .filter((el) => (el as HTMLElement).style?.position === 'fixed');
    expect(ghosts).toEqual([]);
  });
});

describe('the default ghost', () => {
  it('leaves the source row\'s checked radio checked', () => {
    document.body.innerHTML = '<div id="src"><input type="radio" name="g" id="r" checked></div><input type="radio" name="g">';
    const radio = document.getElementById('r') as HTMLInputElement;
    const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
    press(result.current, document.getElementById('src')!);
    firePointer('pointermove', 30, 0);
    firePointer('pointermove', 40, 0);
    expect(document.querySelectorAll('[name="g"]')).toHaveLength(2);
    expect(radio.checked).toBe(true);
    firePointer('pointerup', 40, 0);
    expect(radio.checked).toBe(true);
  });
});

it('enters a zone on the threshold-crossing move', () => {
  const source = document.body.appendChild(document.createElement('div'));
  const target = document.body.appendChild(document.createElement('div'));
  const onOver = vi.fn();
  const onMove = vi.fn();
  const detach = zone(target, { accepts: () => true, onDrop: vi.fn(), onOver, onMove });
  vi.spyOn(document, 'elementFromPoint').mockReturnValue(target);
  const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
  press(result.current, source);
  firePointer('pointermove', 30, 0);
  expect(onOver.mock.calls).toEqual([[true]]);
  expect(onMove).toHaveBeenCalledOnce();
  firePointer('pointercancel', 30, 0);
  detach();
});

it('exits a hovered zone once when the zone detaches before release', () => {
  const source = document.body.appendChild(document.createElement('div'));
  const target = document.body.appendChild(document.createElement('div'));
  const onOver = vi.fn();
  const detach = zone(target, { accepts: () => true, onDrop: vi.fn(), onOver });
  const hit = vi.spyOn(document, 'elementFromPoint').mockReturnValue(target);
  const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
  press(result.current, source);
  firePointer('pointermove', 30, 0);
  firePointer('pointermove', 40, 0);
  expect(onOver.mock.calls).toEqual([[true]]);
  detach();
  target.remove();
  hit.mockReturnValue(null);
  firePointer('pointerup', 40, 0);
  expect(onOver.mock.calls).toEqual([[true], [false]]);
});

it.each([true, false])('routes a nested press when the inner handle accepts it: %s', (accepts) => {
  const outer = document.body.appendChild(document.createElement('div'));
  const inner = outer.appendChild(document.createElement('div'));
  const payload = { kind: 'item', ids: ['a'] };
  const innerPayload = vi.fn(() => accepts ? payload : null);
  const outerPayload = vi.fn(() => payload);
  const innerHandle = renderHook(() => useDragHandle(innerPayload));
  const outerHandle = renderHook(() => useDragHandle(outerPayload));
  press(innerHandle.result.current, inner);
  press(outerHandle.result.current, outer, inner);
  firePointer('pointermove', 30, 0);
  expect(innerPayload).toHaveBeenCalledOnce();
  expect(outerPayload).toHaveBeenCalledTimes(accepts ? 0 : 1);
  const ghost = document.body.lastElementChild!;
  expect(ghost).not.toBe(outer);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(ghost.isConnected).toBe(false);
  firePointer('pointercancel', 30, 0);
});

it.each([['dragged', 30], ['only pressed', 0]])('Escape cancels the drag on screen with a second handle %s', (_, x) => {
  const [first, second] = [1, 2].map((pointerId) => {
    const source = document.body.appendChild(document.createElement('div'));
    const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
    const fire = (type: string, clientX: number) => document.dispatchEvent(Object.assign(new Event(type), {
      clientX, clientY: 0, pointerId, pointerType: 'touch', button: 0, buttons: 1,
    }));
    const down = () => result.current.onPointerDown({
      pointerType: 'touch', button: 0, buttons: 1, pointerId, clientX: 0, clientY: 0, currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);
    return { down, fire };
  });
  first.down();
  first.fire('pointermove', 30);
  const ghost = document.body.querySelector('[inert]')!;
  second.down();
  second.fire('pointermove', x);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(ghost.isConnected).toBe(false);
  first.fire('pointerup', 30);
  second.fire('pointerup', x);
});

it.each(['getPayload', 'createGhost'] as const)('abandons activation when %s removes the source', (callback) => {
  const source = document.body.appendChild(document.createElement('div'));
  const ghost = document.createElement('div');
  const payload = { kind: 'item', ids: ['a'] };
  const removeSource = () => {
    handle.unmount();
    source.remove();
  };
  const handle = renderHook(() => useDragHandle(() => {
    if (callback === 'getPayload') removeSource();
    return payload;
  }, {
    createGhost: () => {
      if (callback === 'createGhost') removeSource();
      return ghost;
    },
  }));
  press(handle.result.current, source);
  firePointer('pointermove', 30, 0);
  expect(ghost.isConnected).toBe(false);
  const click = vi.fn();
  source.addEventListener('click', click);
  source.click();
  expect(click).toHaveBeenCalledOnce();

  const next = document.body.appendChild(document.createElement('div'));
  const nextHandle = renderHook(() => useDragHandle(() => payload, { createGhost: () => ghost }));
  press(nextHandle.result.current, next);
  firePointer('pointermove', 30, 0);
  expect(ghost.isConnected).toBe(true);
  firePointer('pointercancel', 30, 0);
});

it('leaves a press inside a draggable card to its spatial handle', () => {
  const outer = document.body.appendChild(document.createElement('div'));
  const inner = outer.appendChild(document.createElement('div'));
  const onMove = vi.fn();
  const outerPayload = vi.fn(() => ({ kind: 'item', ids: ['a'] }));
  const innerHandle = renderHook(() => useHandleDrag<HTMLDivElement>({ onMove }));
  const outerHandle = renderHook(() => useDragHandle(outerPayload));
  innerHandle.result.current.onPointerDown({
    pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0,
    currentTarget: inner, target: inner, preventDefault: vi.fn(),
  } as unknown as React.PointerEvent<HTMLDivElement>);
  press(outerHandle.result.current, outer, inner);
  firePointer('pointermove', 30, 0);
  expect(onMove).toHaveBeenCalledOnce();
  expect(outerPayload).not.toHaveBeenCalled();
  firePointer('pointerup', 30, 0);
});
