import { beforeAll, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { DRAG_THRESHOLD_PX } from '@weasel-js/routing';
import { useDragHandle, useDropZone } from './pointerDrag';
import { createElement } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { KitSettingsProvider } from '@weasel-js/react';

beforeAll(() => {
  // jsdom doesn't implement elementFromPoint; default to null so findZone returns null
  if (!('elementFromPoint' in document)) {
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      writable: true,
      value: () => null,
    });
  }
});

function firePointer(type: string, init: Partial<PointerEvent> = {}) {
  const ev = new Event(type) as PointerEvent;
  Object.assign(ev, {
    clientX: 0,
    clientY: 0,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    ...init,
  });
  document.dispatchEvent(ev);
  return ev;
}

describe('useDropZone', () => {
  it('returns a stable ref callback', () => {
    const { result, rerender } = renderHook(() =>
      useDropZone({
        accepts: () => true,
        onDrop: () => {},
      }),
    );
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it('stops taking drops once the ref callback is called with null', () => {
    const onOver = vi.fn();
    const onDrop = vi.fn();
    const { result } = renderHook(() =>
      useDropZone<HTMLDivElement>({
        accepts: () => true,
        onDrop,
        onOver,
      }),
    );
    const el = document.createElement('div');
    document.body.appendChild(el);
    result.current(el);
    result.current(null);

    const fromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(el);
    const { result: handle } = renderHook(() =>
      useDragHandle(() => ({ kind: 'item', ids: ['x'] })),
    );
    const source = document.createElement('div');
    document.body.appendChild(source);
    handle.current.onPointerDown({
      pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    firePointer('pointerup', { clientX: 30, clientY: 0 });
    expect(onOver).not.toHaveBeenCalled();
    expect(onDrop).not.toHaveBeenCalled();

    fromPoint.mockRestore();
    document.body.removeChild(source);
    document.body.removeChild(el);
  });
});

describe('useDragHandle', () => {
  it('returns onPointerDown and touchAction style', () => {
    const { result } = renderHook(() => useDragHandle(() => null));
    expect(typeof result.current.onPointerDown).toBe('function');
    expect(result.current.style.touchAction).toBe('none');
  });

  it('ignores non-primary mouse buttons', () => {
    const getPayload = vi.fn(() => ({ kind: 'item', ids: ['a'] }));
    const { result } = renderHook(() => useDragHandle(getPayload));
    const target = document.createElement('div');
    document.body.appendChild(target);
    const fakeReact = {
      pointerType: 'mouse',
      button: 2,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      currentTarget: target,
      target,
    } as unknown as React.PointerEvent<HTMLElement>;
    result.current.onPointerDown(fakeReact);
    firePointer('pointermove', { clientX: 100, clientY: 100 });
    expect(getPayload).not.toHaveBeenCalled();
    firePointer('pointercancel', {});
    document.body.removeChild(target);
  });

  it('ignores pointer downs that target form controls', () => {
    const getPayload = vi.fn(() => ({ kind: 'item', ids: ['a'] }));
    const { result } = renderHook(() => useDragHandle(getPayload));
    const target = document.createElement('div');
    const button = document.createElement('button');
    target.appendChild(button);
    document.body.appendChild(target);
    const fakeReact = {
      pointerType: 'mouse',
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      currentTarget: target,
      target: button,
    } as unknown as React.PointerEvent<HTMLElement>;
    result.current.onPointerDown(fakeReact);
    firePointer('pointermove', { clientX: 100, clientY: 100 });
    expect(getPayload).not.toHaveBeenCalled();
    document.body.removeChild(target);
  });

  it('fetches payload once movement reaches the kit drag threshold', () => {
    const getPayload = vi.fn(() => ({ kind: 'item', ids: ['a'] }));
    const { result } = renderHook(() => useDragHandle(getPayload));
    const target = document.createElement('div');
    document.body.appendChild(target);
    const fakeReact = {
      pointerType: 'mouse',
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      currentTarget: target,
      target,
    } as unknown as React.PointerEvent<HTMLElement>;
    result.current.onPointerDown(fakeReact);

    firePointer('pointermove', { clientX: DRAG_THRESHOLD_PX - 0.5, clientY: 0 });
    expect(getPayload).not.toHaveBeenCalled();

    firePointer('pointermove', { clientX: DRAG_THRESHOLD_PX, clientY: 0 });
    expect(getPayload).toHaveBeenCalledTimes(1);

    // Subsequent moves don't re-trigger getPayload (already started)
    firePointer('pointermove', { clientX: 100, clientY: 100 });
    firePointer('pointerup', { clientX: 100, clientY: 100 });
    expect(getPayload).toHaveBeenCalledTimes(1);
    document.body.removeChild(target);
  });

  it('takes the threshold from gestures.dragPx under a KitSettingsProvider', () => {
    const getPayload = vi.fn(() => ({ kind: 'item', ids: ['a'] }));
    const { result } = renderHook(() => useDragHandle(getPayload), {
      wrapper: ({ children }) => createElement(KitSettingsProvider, { value: { gestures: { dragPx: 20 } } }, children),
    });
    const target = document.createElement('div');
    document.body.appendChild(target);
    result.current.onPointerDown({
      pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0, currentTarget: target, target,
    } as unknown as React.PointerEvent<HTMLElement>);

    firePointer('pointermove', { clientX: 19, clientY: 0 });
    expect(getPayload).not.toHaveBeenCalled();
    firePointer('pointermove', { clientX: 20, clientY: 0 });
    expect(getPayload).toHaveBeenCalledTimes(1);
    firePointer('pointerup', { clientX: 20, clientY: 0 });
    document.body.removeChild(target);
  });

  it('aborts cleanly if getPayload returns null (no drag started)', () => {
    const getPayload = vi.fn(() => null);
    const { result } = renderHook(() => useDragHandle(getPayload));
    const target = document.createElement('div');
    document.body.appendChild(target);
    const fakeReact = {
      pointerType: 'mouse',
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      currentTarget: target,
      target,
    } as unknown as React.PointerEvent<HTMLElement>;
    const elsBefore = document.body.querySelectorAll('div').length;
    result.current.onPointerDown(fakeReact);
    firePointer('pointermove', { clientX: 50, clientY: 0 });
    expect(getPayload).toHaveBeenCalledTimes(1);
    // No new ghost element appended (would be a cloned div if a drag had started)
    expect(document.body.querySelectorAll('div').length).toBe(elsBefore);
    firePointer('pointerup', { clientX: 50, clientY: 0 });
    document.body.removeChild(target);
  });

  it('drag + drop: invokes drop zone onDrop with payload', () => {
    const onDrop = vi.fn();
    const onOver = vi.fn();
    const { result: zoneRef } = renderHook(() =>
      useDropZone<HTMLDivElement>({
        accepts: (k) => k === 'item',
        onDrop,
        onOver,
      }),
    );
    const zoneEl = document.createElement('div');
    document.body.appendChild(zoneEl);
    zoneRef.current(zoneEl);

    // Stub elementFromPoint to return zone element
    const fromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(zoneEl);
    // Stub contains so any descendant test passes
    zoneEl.contains = ((other: Node | null) => other === zoneEl) as Node['contains'];

    const { result: handle } = renderHook(() =>
      useDragHandle(() => ({ kind: 'item', ids: ['x', 'y'] })),
    );
    const source = document.createElement('div');
    Object.defineProperty(source, 'getBoundingClientRect', {
      value: () => ({ width: 20, height: 20, x: 0, y: 0, left: 0, top: 0, right: 20, bottom: 20, toJSON() {} }),
    });
    document.body.appendChild(source);

    handle.current.onPointerDown({
      pointerType: 'mouse',
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      currentTarget: source,
      target: source,
    } as unknown as React.PointerEvent<HTMLElement>);

    // Past threshold -> drag begins
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    // Hover into zone
    firePointer('pointermove', { clientX: 50, clientY: 50 });
    expect(onOver).toHaveBeenCalledWith(true);
    // Drop
    firePointer('pointerup', { clientX: 60, clientY: 60 });
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop.mock.calls[0][0]).toMatchObject({ kind: 'item', ids: ['x', 'y'] });
    expect(onOver).toHaveBeenLastCalledWith(false);

    fromPoint.mockRestore();
    document.body.removeChild(source);
    document.body.removeChild(zoneEl);
  });

  it('a throwing onDrop still ends the drag session', () => {
    const { result: zoneRef } = renderHook(() =>
      useDropZone<HTMLDivElement>({
        accepts: () => true,
        onDrop: () => { throw new Error('consumer blew up'); },
      }),
    );
    const zoneEl = document.createElement('div');
    document.body.appendChild(zoneEl);
    zoneRef.current(zoneEl);
    const fromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(zoneEl);
    zoneEl.contains = (() => true) as Node['contains'];

    const getPayload = vi.fn(() => ({ kind: 'item', ids: ['x'] }));
    const { result: handle } = renderHook(() => useDragHandle(getPayload));
    const source = document.createElement('div');
    Object.defineProperty(source, 'getBoundingClientRect', {
      value: () => ({ width: 20, height: 20, x: 0, y: 0, left: 0, top: 0, right: 20, bottom: 20, toJSON() {} }),
    });
    document.body.appendChild(source);
    const press = () => handle.current.onPointerDown({
      pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    press();
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    const ghostsMidDrag = document.body.children.length;
    firePointer('pointerup', { clientX: 30, clientY: 0 });
    expect(consoleError).toHaveBeenCalled();
    // Ghost gone, and the next drag is not blocked by a stranded session.
    expect(document.body.children.length).toBe(ghostsMidDrag - 1);

    press();
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    expect(document.body.children.length).toBe(ghostsMidDrag);
    firePointer('pointercancel', {});

    zoneRef.current(null);
    consoleError.mockRestore();
    fromPoint.mockRestore();
    document.body.removeChild(source);
    document.body.removeChild(zoneEl);
  });

  it('a zone whose onOver or onMove throws still takes the drop, and the drag still ends, as with onDrop', () => {
    const onDrop = vi.fn();
    const { result: zoneRef } = renderHook(() =>
      useDropZone<HTMLDivElement>({
        accepts: () => true,
        onDrop,
        onOver: () => { throw new Error('over blew up'); },
        onMove: () => { throw new Error('move blew up'); },
      }),
    );
    const zoneEl = document.createElement('div');
    document.body.appendChild(zoneEl);
    zoneRef.current(zoneEl);
    const fromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(zoneEl);
    zoneEl.contains = (() => true) as Node['contains'];

    const { result: handle } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['x'] })));
    const source = document.createElement('div');
    Object.defineProperty(source, 'getBoundingClientRect', {
      value: () => ({ width: 20, height: 20, x: 0, y: 0, left: 0, top: 0, right: 20, bottom: 20, toJSON() {} }),
    });
    document.body.appendChild(source);
    const press = () => handle.current.onPointerDown({
      pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = document.body.children.length;
    press();
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    firePointer('pointermove', { clientX: 40, clientY: 0 });
    firePointer('pointerup', { clientX: 40, clientY: 0 });
    expect(onDrop).toHaveBeenCalledOnce();
    expect(document.body.children.length).toBe(before);
    expect(consoleError).toHaveBeenCalled();

    press();
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    expect(document.body.children.length).toBe(before + 1);
    firePointer('pointercancel', {});
    expect(document.body.children.length).toBe(before);

    zoneRef.current(null);
    consoleError.mockRestore();
    fromPoint.mockRestore();
    document.body.removeChild(source);
    document.body.removeChild(zoneEl);
  });

  it('unmounting mid-press drops the pending listeners', () => {
    const getPayload = vi.fn(() => ({ kind: 'item', ids: ['x'] }));
    const { result, unmount } = renderHook(() => useDragHandle(getPayload));
    const source = document.createElement('div');
    document.body.appendChild(source);
    result.current.onPointerDown({
      pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);

    unmount();
    firePointer('pointermove', { clientX: 100, clientY: 100 });
    expect(getPayload).not.toHaveBeenCalled();
    document.body.removeChild(source);
  });

  it('unmounting after the threshold takes the ghost with it', () => {
    // The pre- and post-threshold phases used to own separate listener
    // triples, and only the pre-threshold one was cleaned up on unmount: a
    // component torn down mid-drag left the ghost in the body and `activeDrag`
    // set, which blocks every later drag process-wide.
    const source = document.createElement('div');
    Object.defineProperty(source, 'getBoundingClientRect', {
      value: () => ({ width: 20, height: 20, x: 0, y: 0, left: 0, top: 0, right: 20, bottom: 20, toJSON() {} }),
    });
    document.body.appendChild(source);
    const { result, unmount } = renderHook(() =>
      useDragHandle(() => ({ kind: 'item', ids: ['x'] })),
    );
    const before = document.body.children.length;
    result.current.onPointerDown({
      pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    expect(document.body.children.length).toBe(before + 1);

    unmount();
    expect(document.body.children.length).toBe(before);

    document.body.removeChild(source);
  });

  it('a second pointer pressed and lifted mid-drag leaves the drag to unmount cleanly', () => {
    const source = document.createElement('div');
    Object.defineProperty(source, 'getBoundingClientRect', {
      value: () => ({ width: 20, height: 20, x: 0, y: 0, left: 0, top: 0, right: 20, bottom: 20, toJSON() {} }),
    });
    document.body.appendChild(source);
    const { result, unmount } = renderHook(() =>
      useDragHandle(() => ({ kind: 'item', ids: ['x'] })),
    );
    const before = document.body.children.length;
    const press = (pointerId: number) => result.current.onPointerDown({
      pointerType: 'touch', button: 0, pointerId, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);
    press(1);
    firePointer('pointermove', { pointerId: 1, pointerType: 'touch', clientX: 30, clientY: 0 });
    expect(document.body.children.length).toBe(before + 1);
    press(2);
    firePointer('pointerup', { pointerId: 2, pointerType: 'touch', clientX: 0, clientY: 0 });

    unmount();
    expect(document.body.children.length).toBe(before);
    document.body.removeChild(source);
  });

  it('a second pointer does not drive or end the drag', () => {
    const getPayload = vi.fn(() => ({ kind: 'item', ids: ['x'] }));
    const { result } = renderHook(() => useDragHandle(getPayload));
    const source = document.createElement('div');
    document.body.appendChild(source);
    result.current.onPointerDown({
      pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);

    firePointer('pointermove', { pointerId: 2, clientX: 30, clientY: 0 });
    firePointer('pointerup', { pointerId: 2, clientX: 30, clientY: 0 });
    expect(getPayload).not.toHaveBeenCalled();

    firePointer('pointermove', { clientX: 30, clientY: 0 });
    expect(getPayload).toHaveBeenCalledTimes(1);
    firePointer('pointercancel', {});
    document.body.removeChild(source);
  });

  it('ignores drag when zone.accepts returns false', () => {
    const onDrop = vi.fn();
    const { result: zoneRef } = renderHook(() =>
      useDropZone<HTMLDivElement>({
        accepts: () => false,
        onDrop,
      }),
    );
    const zoneEl = document.createElement('div');
    document.body.appendChild(zoneEl);
    zoneRef.current(zoneEl);
    const fromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(zoneEl);
    zoneEl.contains = (() => true) as Node['contains'];

    const { result: handle } = renderHook(() =>
      useDragHandle(() => ({ kind: 'item', ids: ['x'] })),
    );
    const source = document.createElement('div');
    Object.defineProperty(source, 'getBoundingClientRect', {
      value: () => ({ width: 20, height: 20, x: 0, y: 0, left: 0, top: 0, right: 20, bottom: 20, toJSON() {} }),
    });
    document.body.appendChild(source);

    handle.current.onPointerDown({
      pointerType: 'mouse',
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      currentTarget: source,
      target: source,
    } as unknown as React.PointerEvent<HTMLElement>);
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    firePointer('pointerup', { clientX: 30, clientY: 0 });
    expect(onDrop).not.toHaveBeenCalled();

    fromPoint.mockRestore();
    document.body.removeChild(source);
    document.body.removeChild(zoneEl);
  });
});

describe('pointerDrag — abandoned render', () => {
  function makeSource(): HTMLElement {
    const source = document.createElement('div');
    Object.defineProperty(source, 'getBoundingClientRect', {
      value: () => ({ width: 20, height: 20, x: 0, y: 0, left: 0, top: 0, right: 20, bottom: 20, toJSON() {} }),
    });
    document.body.appendChild(source);
    return source;
  }
  function press(onPointerDown: (e: React.PointerEvent<HTMLElement>) => void, source: HTMLElement) {
    onPointerDown({
      pointerType: 'mouse', button: 0, pointerId: 1, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);
  }

  it('useDragHandle builds its ghost with the committed options', () => {
    const ghostA = vi.fn(() => document.createElement('div'));
    const ghostB = vi.fn(() => document.createElement('div'));
    const getPayload = () => ({ kind: 'item', ids: ['x'] });
    let api: ReturnType<typeof useDragHandle> | undefined;
    function Probe({ createGhost }: { createGhost: () => HTMLElement }) {
      const r = useDragHandle(getPayload, { createGhost });
      if (createGhost === ghostA) api = r;
      return null;
    }
    renderThenAbandon(ghostA, ghostB, (createGhost) => createElement(Probe, { createGhost }));
    const source = makeSource();
    press(api!.onPointerDown, source);
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    firePointer('pointerup', { clientX: 30, clientY: 0 });
    expect(ghostA).toHaveBeenCalledOnce();
    expect(ghostB).not.toHaveBeenCalled();
    document.body.removeChild(source);
  });

  it('keeps a custom ghost from catching the pointer, so the zone under it takes the drop', () => {
    const ghost = document.createElement('div');
    const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['x'] }), { createGhost: () => ghost }));
    const source = makeSource();
    press(result.current.onPointerDown, source);
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    expect(ghost.style.pointerEvents).toBe('none');
    firePointer('pointerup', { clientX: 30, clientY: 0 });
    document.body.removeChild(source);
  });

  it('useDropZone drops into the committed callbacks', () => {
    const dropA = vi.fn();
    const dropB = vi.fn();
    let zone: ((el: HTMLDivElement | null) => void) | undefined;
    let handle: ReturnType<typeof useDragHandle> | undefined;
    const getPayload = () => ({ kind: 'item', ids: ['x'] });
    function Probe({ onDrop }: { onDrop: () => void }) {
      const r = useDropZone<HTMLDivElement>({ accepts: () => true, onDrop });
      const h = useDragHandle(getPayload);
      if (onDrop === dropA) { zone = r; handle = h; }
      return null;
    }
    renderThenAbandon(dropA, dropB, (onDrop) => createElement(Probe, { onDrop }));
    const zoneEl = document.createElement('div');
    document.body.appendChild(zoneEl);
    zone!(zoneEl);
    const fromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(zoneEl);
    zoneEl.contains = ((other: Node | null) => other === zoneEl) as Node['contains'];
    const source = makeSource();
    press(handle!.onPointerDown, source);
    firePointer('pointermove', { clientX: 30, clientY: 0 });
    firePointer('pointermove', { clientX: 50, clientY: 50 });
    firePointer('pointerup', { clientX: 60, clientY: 60 });
    expect(dropA).toHaveBeenCalledOnce();
    expect(dropB).not.toHaveBeenCalled();
    zone!(null);
    fromPoint.mockRestore();
    document.body.removeChild(source);
    document.body.removeChild(zoneEl);
  });

  it('drops nothing on a release the document never saw', () => {
    const onDrop = vi.fn();
    const { result: zone } = renderHook(() => useDropZone<HTMLDivElement>({ accepts: () => true, onDrop }));
    const el = document.createElement('div');
    document.body.appendChild(el);
    zone.current(el);
    const fromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(el);
    const { result: handle } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['x'] })));
    const source = document.createElement('div');
    document.body.appendChild(source);
    handle.current.onPointerDown({
      pointerType: 'mouse', button: 0, buttons: 1, pointerId: 1, clientX: 0, clientY: 0,
      currentTarget: source, target: source,
    } as unknown as React.PointerEvent<HTMLElement>);
    firePointer('pointermove', { clientX: 30, clientY: 0, buttons: 1 });
    firePointer('pointermove', { clientX: 40, clientY: 0, buttons: 0 });
    expect(onDrop).not.toHaveBeenCalled();
    fromPoint.mockRestore();
    zone.current(null);
    source.remove();
    el.remove();
  });
});

it('ignores a press on a form control inside an open shadow root', () => {
  const getPayload = vi.fn(() => ({ kind: 'item', ids: ['a'] }));
  const { result } = renderHook(() => useDragHandle(getPayload));
  const target = document.createElement('div');
  const host = document.createElement('div');
  const control = document.createElement('input');
  host.attachShadow({ mode: 'open' }).append(control);
  target.append(host);
  document.body.append(target);
  target.addEventListener('pointerdown', (nativeEvent) => result.current.onPointerDown({
    nativeEvent, currentTarget: target, target: nativeEvent.target,
    pointerType: 'mouse', pointerId: 1, button: 0, clientX: 0, clientY: 0,
  } as unknown as React.PointerEvent<HTMLElement>));
  try {
    control.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    firePointer('pointermove', { clientX: 100 });
    expect(getPayload).not.toHaveBeenCalled();
  } finally {
    firePointer('pointercancel');
    target.remove();
  }
});

it.each(['payload', 'ghost'])('releases the press immediately when the %s factory throws', (factory) => {
  const error = new Error('drag preview failed');
  const payload = { kind: 'item', ids: ['a'] };
  const { result } = renderHook(() => useDragHandle(
    () => {
      if (factory === 'payload') throw error;
      return payload;
    },
    { createGhost: () => { throw error; } },
  ));
  const target = document.body.appendChild(document.createElement('div'));
  const onError = (event: ErrorEvent) => {
    if (event.error === error) event.preventDefault();
  };
  window.addEventListener('error', onError);
  result.current.onPointerDown({
    currentTarget: target, target, pointerType: 'mouse', pointerId: 1, button: 0, clientX: 0, clientY: 0,
  } as unknown as React.PointerEvent<HTMLElement>);
  try {
    firePointer('pointermove', { clientX: 100 });
    expect(target.dispatchEvent(new Event('dragstart', { cancelable: true }))).toBe(true);
  } finally {
    firePointer('pointercancel');
    window.removeEventListener('error', onError);
    target.remove();
  }
});

it('keeps Escape in the document where it was pressed', () => {
  const { result: live } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
  const { result: pending } = renderHook(() => useDragHandle(() => null));
  const target = document.body.appendChild(document.createElement('div'));
  const frame = document.body.appendChild(document.createElement('iframe'));
  const otherDoc = frame.contentDocument!;
  const otherTarget = otherDoc.body.appendChild(otherDoc.createElement('div'));
  const press = (el: HTMLElement, pointerId: number) => ({
    currentTarget: el, target: el, pointerType: 'mouse', pointerId, button: 0, clientX: 0, clientY: 0,
  } as unknown as React.PointerEvent<HTMLElement>);
  try {
    live.current.onPointerDown(press(target, 1));
    firePointer('pointermove', { clientX: 100 });
    const ghost = document.querySelector('[inert]');
    expect(ghost).not.toBeNull();
    pending.current.onPointerDown(press(otherTarget, 2));
    otherDoc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(ghost?.isConnected).toBe(true);
    expect(otherTarget.dispatchEvent(new Event('dragstart', { cancelable: true }))).toBe(true);
  } finally {
    firePointer('pointercancel');
    target.remove();
    frame.remove();
  }
});

it('releases a replacement drop zone registered from the previous zone’s exit callback', () => {
  const target = document.body.appendChild(document.createElement('div'));
  const first = document.body.appendChild(document.createElement('div'));
  const replacement = document.body.appendChild(document.createElement('div'));
  const onDrop = vi.fn();
  const leave = vi.fn((over: boolean) => {
    if (!over) bind.current(replacement);
  });
  const { result: bind } = renderHook(() => useDropZone({ accepts: () => true, onDrop, onOver: leave }));
  const { result: handle } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
  const fromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(first);
  try {
    bind.current(first);
    handle.current.onPointerDown({
      currentTarget: target, target, pointerType: 'mouse', pointerId: 1, button: 0, clientX: 0, clientY: 0,
    } as unknown as React.PointerEvent<HTMLElement>);
    firePointer('pointermove', { clientX: 100 });
    expect(leave).toHaveBeenCalledExactlyOnceWith(true);
    bind.current(null);
    expect(leave).toHaveBeenLastCalledWith(false);
    bind.current(null);
    fromPoint.mockReturnValue(replacement);
    firePointer('pointerup', { clientX: 100 });
    expect(onDrop).not.toHaveBeenCalled();
  } finally {
    firePointer('pointercancel');
    fromPoint.mockRestore();
    first.remove();
    replacement.remove();
    target.remove();
  }
});
