import { act, render } from '@testing-library/react';
import { createRef, useEffect } from 'react';
import { describe, expect, it } from 'vitest';
import type { Dispatcher, OngoingOverlay } from '@weasel-js/routing';
import type { View } from 'core/viewport/view';
import { GestureReason } from './GestureReason';
import { ViewRegistryProvider, useOptionalViewRegistry, type ViewRegistration } from './viewRegistry';

function fakeDispatcher(overlays: () => readonly OngoingOverlay[]) {
  const subs = new Set<() => void>();
  const dispatcher = {
    inFlight: () => new Map([['g', { overlay: () => overlays() }]]),
    subscribe: (fn: () => void) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  } as unknown as Dispatcher;
  return { dispatcher, pump: () => subs.forEach((fn) => fn()) };
}

function mount(overlays: () => readonly OngoingOverlay[]) {
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () => ({ left: 100, top: 50, right: 500, bottom: 350, width: 400, height: 300, x: 100, y: 50, toJSON: () => ({}) });
  const canvasRef = { current: canvas };
  const viewRef = createRef<View>() as { current: View };
  viewRef.current = { x: 10, y: 0, scale: { x: 2, y: 2 } } as View;
  const { dispatcher, pump } = fakeDispatcher(overlays);
  const out = render(<GestureReason dispatcher={dispatcher} canvasRef={canvasRef} viewRef={viewRef} />);
  return { ...out, pump };
}

describe('GestureReason', () => {
  it('shows an in-flight reason beside the pointer, and nothing once it is gone', () => {
    let overlays: readonly OngoingOverlay[] = [];
    const { pump, queryByRole } = mount(() => overlays);
    expect(queryByRole('status')).toBeNull();
    overlays = [{ kind: 'reason', at: { x: 20, y: 30 }, text: 'Only effects go here' }];
    act(pump);
    const tag = queryByRole('status')!;
    expect(tag.textContent).toBe('Only effects go here');
    // The view's camera stands at x 10, so world (20, 30) is screen (20, 60) on a canvas at (100, 50).
    expect(tag.style.left).toBe(`${100 + 20 + 14}px`);
    expect(tag.style.top).toBe(`${50 + 60 + 14}px`);
    overlays = [{ kind: 'polyline', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], role: 'refused' }];
    act(pump);
    expect(queryByRole('status')).toBeNull();
  });
  it('follows a camera that moves with no gesture publishing, on the next paint', () => {
    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = () => ({ left: 100, top: 50, right: 500, bottom: 350, width: 400, height: 300, x: 100, y: 50, toJSON: () => ({}) });
    const viewRef = { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } as View };
    const { dispatcher, pump } = fakeDispatcher(() => [{ kind: 'reason', at: { x: 20, y: 30 }, text: 'No' }]);
    const frames = new Set<(time: number) => void>();
    const canvasApi = { subscribeFrame: (fn: (time: number) => void) => { frames.add(fn); return () => { frames.delete(fn); }; } };
    const { queryByRole } = render(<GestureReason dispatcher={dispatcher} canvasRef={{ current: canvas }} viewRef={viewRef} canvasApi={canvasApi} />);
    act(pump);
    expect(queryByRole('status')!.style.left).toBe(`${100 + 20 + 14}px`);
    viewRef.current = { x: 10, y: 0, scale: { x: 1, y: 1 } } as View;
    act(() => frames.forEach((fn) => fn(0)));
    expect(queryByRole('status')!.style.left).toBe(`${100 + 10 + 14}px`);
  });
  it("shows a reason a gesture inside a view posts, placed through that view's map", () => {
    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = () => ({ left: 100, top: 50, right: 500, bottom: 350, width: 400, height: 300, x: 100, y: 50, toJSON: () => ({}) });
    const viewRef = { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } as View };
    const surface = fakeDispatcher(() => []);
    let overlays: readonly OngoingOverlay[] = [];
    const inView = fakeDispatcher(() => overlays);
    const reg = {
      id: 'pip', order: 0, target: { dispatcher: inView.dispatcher },
      worldToCanvas: (x: number, y: number) => ({ x: 200 + x / 2, y: 100 + y / 2 }),
    } as unknown as ViewRegistration;
    function Register() {
      const registry = useOptionalViewRegistry()!;
      useEffect(() => registry.register(reg, reg), [registry]);
      return null;
    }
    const { queryByRole } = render(
      <ViewRegistryProvider>
        <Register />
        <GestureReason dispatcher={surface.dispatcher} canvasRef={{ current: canvas }} viewRef={viewRef} />
      </ViewRegistryProvider>,
    );
    overlays = [{ kind: 'reason', at: { x: 20, y: 40 }, text: 'Not here' }];
    act(inView.pump);
    const tag = queryByRole('status')!;
    expect(tag.textContent).toBe('Not here');
    expect(tag.style.left).toBe(`${100 + 210 + 14}px`);
    expect(tag.style.top).toBe(`${50 + 120 + 14}px`);
  });
});

describe('GestureReason over a canvas with its own clientToWorld', () => {
  it('sits beside the pointer, which a world point cannot be carried back to', () => {
    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = () => ({ left: 100, top: 50, right: 500, bottom: 350, width: 400, height: 300, x: 100, y: 50, toJSON: () => ({}) });
    const viewRef = { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } as View };
    const { dispatcher, pump } = fakeDispatcher(() => [{ kind: 'reason', at: { x: 20, y: 30 }, text: 'No' }]);
    const { queryByRole } = render(<GestureReason dispatcher={dispatcher} canvasRef={{ current: canvas }} viewRef={viewRef} atPointer />);
    act(() => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: 300, clientY: 200 })); });
    act(pump);
    expect(queryByRole('status')!.style.left).toBe(`${300 + 14}px`);
    expect(queryByRole('status')!.style.top).toBe(`${200 + 14}px`);
  });
});

describe('GestureReason at the pointer, before it moves', () => {
  it('places the tag at a press that no pointermove preceded', () => {
    const canvas = document.createElement('canvas');
    const viewRef = { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } as View };
    const { dispatcher, pump } = fakeDispatcher(() => [{ kind: 'reason', at: { x: 20, y: 30 }, text: 'No' }]);
    const { queryByRole } = render(<GestureReason dispatcher={dispatcher} canvasRef={{ current: canvas }} viewRef={viewRef} atPointer />);
    act(() => { document.dispatchEvent(new MouseEvent('pointerdown', { clientX: 120, clientY: 90 })); });
    act(pump);
    expect(queryByRole('status')!.style.left).toBe(`${120 + 14}px`);
    expect(queryByRole('status')!.style.top).toBe(`${90 + 14}px`);
  });
  it("places a view's reason at the pointer too, which the surface's clientToWorld cannot be inverted to", () => {
    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = () => ({ left: 100, top: 50, right: 500, bottom: 350, width: 400, height: 300, x: 100, y: 50, toJSON: () => ({}) });
    const viewRef = { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } as View };
    const surface = fakeDispatcher(() => []);
    const inView = fakeDispatcher(() => [{ kind: 'reason', at: { x: 20, y: 40 }, text: 'Not here' }]);
    const reg = {
      id: 'pip', order: 0, target: { dispatcher: inView.dispatcher },
      worldToCanvas: (x: number, y: number) => ({ x: 200 + x / 2, y: 100 + y / 2 }),
    } as unknown as ViewRegistration;
    function Register() {
      const registry = useOptionalViewRegistry()!;
      useEffect(() => registry.register(reg, reg), [registry]);
      return null;
    }
    const { queryByRole } = render(
      <ViewRegistryProvider>
        <Register />
        <GestureReason dispatcher={surface.dispatcher} canvasRef={{ current: canvas }} viewRef={viewRef} atPointer />
      </ViewRegistryProvider>,
    );
    act(() => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: 333, clientY: 222 })); });
    act(inView.pump);
    expect(queryByRole('status')!.style.left).toBe(`${333 + 14}px`);
    expect(queryByRole('status')!.style.top).toBe(`${222 + 14}px`);
  });
});

describe('GestureReason near the window edge', () => {
  it("flips to the pointer's other side rather than run off the right or bottom edge", () => {
    const rect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      if (this.getAttribute('role') !== 'status') return rect.call(this);
      const left = parseFloat(this.style.left) || 0;
      const top = parseFloat(this.style.top) || 0;
      return { left, top, right: left + 200, bottom: top + 40, width: 200, height: 40, x: left, y: top, toJSON: () => ({}) };
    };
    try {
      const canvas = document.createElement('canvas');
      const viewRef = { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } as View };
      const { dispatcher, pump } = fakeDispatcher(() => [{ kind: 'reason', at: { x: 0, y: 0 }, text: 'No' }]);
      const { queryByRole } = render(<GestureReason dispatcher={dispatcher} canvasRef={{ current: canvas }} viewRef={viewRef} atPointer />);
      const [x, y] = [window.innerWidth - 50, window.innerHeight - 10];
      act(() => { document.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y })); });
      act(pump);
      expect(queryByRole('status')!.style.left).toBe(`${x - 14 - 200}px`);
      expect(queryByRole('status')!.style.top).toBe(`${y - 14 - 40}px`);
    } finally {
      HTMLElement.prototype.getBoundingClientRect = rect;
    }
  });
});
