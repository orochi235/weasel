import { describe, it, expect } from 'vitest';
import { ActionDisabledReason } from '@weasel-js/routing';
import { viewportWheelPanAction, createViewportWheelPanAction } from './viewportWheelPan';
import { viewportZoomAction } from './viewportZoom';
import type { View } from 'core/viewport/view';
import type { ViewApi } from '../depTypes/depSchema';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeView(initial: View = { x: 0, y: 0, scale: { x: 1, y: 1 } }): ViewApi & { _value: View } {
  let v = initial;
  return {
    _value: initial,
    get() { return v; },
    set(next) { v = next; (this as unknown as { _value: View })._value = next; },
  };
}

function getImmediateInvoker(action: typeof viewportWheelPanAction) {
  if (!action.invoker || action.invoker.timing !== 'immediate') {
    throw new Error('Expected immediate invoker');
  }
  return action.invoker;
}

// ---------------------------------------------------------------------------
// Descriptor shape
// ---------------------------------------------------------------------------

describe('viewportWheelPanAction descriptor', () => {
  it('declares id, label, plain-wheel + shift-wheel bindings, and immediate timing', () => {
    expect(viewportWheelPanAction.id).toBe('viewport.wheelPan');
    expect(viewportWheelPanAction.label).toBe('Pan (wheel)');
    expect(viewportWheelPanAction.defaultBinding).toEqual([
      { spec: { kind: 'wheel' }, opts: { id: 'viewport.wheelPan.wheel' } },
      { spec: { kind: 'wheel', mods: { shift: true } }, opts: { id: 'viewport.wheelPan.swapAxis', params: { swapAxis: true } } },
    ]);
    expect(viewportWheelPanAction.invoker?.timing).toBe('immediate');
  });

  it('requires view dep', () => {
    expect(viewportWheelPanAction.requires).toContain('view');
  });

});

// ---------------------------------------------------------------------------
// Invoker behaviour
// ---------------------------------------------------------------------------

describe('viewportWheelPanAction invoker', () => {
  it('pans x and y by deltaX/deltaY divided by scale', () => {
    const view = makeView({ x: 10, y: 20, scale: { x: 2, y: 2 } });
    const invoker = getImmediateInvoker(viewportWheelPanAction);
    invoker.run({ view }, { deltaX: 40, deltaY: 60 });
    // dx = 40/2 = 20, dy = 60/2 = 30
    expect(view._value.x).toBe(30);
    expect(view._value.y).toBe(50);
  });

  it('does not pan when deltaX/deltaY are zero', () => {
    const view = makeView({ x: 5, y: 5, scale: { x: 1, y: 1 } });
    const invoker = getImmediateInvoker(viewportWheelPanAction);
    invoker.run({ view }, { deltaX: 0, deltaY: 0 });
    expect(view._value.x).toBe(5);
    expect(view._value.y).toBe(5);
  });

  it('does not pan when params are absent (legacy bridge)', () => {
    const view = makeView({ x: 5, y: 5, scale: { x: 1, y: 1 } });
    const invoker = getImmediateInvoker(viewportWheelPanAction);
    invoker.run({ view }, undefined);
    expect(view._value.x).toBe(5);
    expect(view._value.y).toBe(5);
  });

  it('preserves scale in the updated view', () => {
    const scale = { x: 3, y: 3 };
    const view = makeView({ x: 0, y: 0, scale });
    const invoker = getImmediateInvoker(viewportWheelPanAction);
    invoker.run({ view }, { deltaX: 30, deltaY: 30 });
    expect(view._value.scale).toEqual(scale);
  });

  it('shift+wheel (swapAxis): routes deltaY into the x axis when deltaX is zero', () => {
    const view = makeView({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    const invoker = getImmediateInvoker(viewportWheelPanAction);
    invoker.run({ view }, { deltaX: 0, deltaY: 50, swapAxis: true });
    expect(view._value.x).toBe(50);
    expect(view._value.y).toBe(0);
  });

  it('shift+wheel (swapAxis): prefers deltaX when present (trackpad horizontal swipe)', () => {
    const view = makeView({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    const invoker = getImmediateInvoker(viewportWheelPanAction);
    invoker.run({ view }, { deltaX: 30, deltaY: 70, swapAxis: true });
    expect(view._value.x).toBe(30);
    expect(view._value.y).toBe(0);
  });

  it('is a no-op when view dep is absent', () => {
    const invoker = getImmediateInvoker(viewportWheelPanAction);
    expect(() => invoker.run({}, { deltaX: 10, deltaY: 10 })).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Axis locking
// ---------------------------------------------------------------------------

describe('viewportWheelPanAction axis locking', () => {
  const run = getImmediateInvoker(viewportWheelPanAction).run;

  it("axis 'x' leaves y alone", () => {
    const view = makeView({ x: 10, y: 20, scale: { x: 1, y: 1 } });
    run({ view }, { deltaX: 5, deltaY: 7, axis: 'x' });
    expect(view._value.x).toBe(15);
    expect(view._value.y).toBe(20);
  });

  it("axis 'y' leaves x alone", () => {
    const view = makeView({ x: 10, y: 20, scale: { x: 1, y: 1 } });
    run({ view }, { deltaX: 5, deltaY: 7, axis: 'y' });
    expect(view._value.x).toBe(10);
    expect(view._value.y).toBe(27);
  });

  it("defaults to 'both' when no axis param is given", () => {
    const view = makeView({ x: 10, y: 20, scale: { x: 1, y: 1 } });
    run({ view }, { deltaX: 5, deltaY: 7 });
    expect(view._value.x).toBe(15);
    expect(view._value.y).toBe(27);
  });

  it('bars a shift-wheel swap routed into a locked-out axis', () => {
    // swapAxis sends deltaY into x; axis 'y' forbids x, so nothing moves.
    const view = makeView({ x: 10, y: 20, scale: { x: 1, y: 1 } });
    run({ view }, { deltaY: 9, swapAxis: true, axis: 'y' });
    expect(view._value.x).toBe(10);
    expect(view._value.y).toBe(20);
  });
});

describe('createViewportWheelPanAction', () => {
  const pan = (axis: 'both' | 'x' | 'y', params: Record<string, unknown>) => {
    const view = makeView({ x: 10, y: 20, scale: { x: 1, y: 1 } });
    getImmediateInvoker(createViewportWheelPanAction({ axis })).run({ view }, params);
    return view._value;
  };

  it('holds every invocation to the configured axis, a trigger with no axis param included', () => {
    expect(pan('x', { deltaY: 100 })).toMatchObject({ x: 10, y: 20 });
    expect(pan('x', { deltaX: 5, deltaY: 100 })).toMatchObject({ x: 15, y: 20 });
    expect(pan('y', { deltaX: 5, deltaY: 7 })).toMatchObject({ x: 10, y: 27 });
    expect(pan('both', { deltaX: 5, deltaY: 7 })).toMatchObject({ x: 15, y: 27 });
  });

  it('holds the shift-swapped delta to the configured axis', () => {
    expect(pan('x', { deltaY: 9, swapAxis: true })).toMatchObject({ x: 19, y: 20 });
    expect(pan('y', { deltaY: 9, swapAxis: true })).toMatchObject({ x: 10, y: 20 });
    expect(pan('both', { deltaY: 9, swapAxis: true })).toMatchObject({ x: 19, y: 20 });
  });

  it('lets an axis passed in params outrank the configured one', () => {
    expect(pan('x', { deltaX: 5, deltaY: 7, axis: 'y' })).toMatchObject({ x: 10, y: 27 });
  });

  it("keeps the descriptor's id and default bindings", () => {
    const action = createViewportWheelPanAction({ axis: 'x' });
    expect(action.id).toBe('viewport.wheelPan');
    expect(action.defaultBinding).toEqual(viewportWheelPanAction.defaultBinding);
  });
});

describe('viewportWheelPanAction and a pan coast', () => {
  it('stops a running coast before it pans', () => {
    const view = makeView();
    let stopped = 0;
    view.stopDecay = () => { stopped++; };
    getImmediateInvoker(viewportWheelPanAction).run({ view }, { deltaX: 0, deltaY: 10 });
    expect(stopped).toBe(1);
  });
});

describe('viewport.wheelPan and viewport.zoom without a view', () => {
  it('let the input fall through rather than take it and do nothing', () => {
    for (const a of [viewportWheelPanAction, viewportZoomAction]) {
      expect(a.enabled?.({} as never)).toBe(ActionDisabledReason.NotApplicable);
      expect(a.enabled?.({ view: { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), set: () => {} } } as never)).toBe(true);
    }
  });
});
