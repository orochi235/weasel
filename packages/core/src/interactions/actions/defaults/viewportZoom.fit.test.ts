import { describe, it, expect } from 'vitest';
import { matchSpec, type InputEvent } from '@weasel-js/gestures';
import { createViewportZoomAction, viewportZoomAction } from './viewportZoom';
import type { View } from 'core/viewport/view';
import type { ViewApi } from '../depTypes/depSchema';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { HOME_VIEW } from 'core/viewport/homeView';

const HOST = { width: 400, height: 200 };

function fitView(
  content: Bounds | null, from: View = { x: 0, y: 0, scale: { x: 1, y: 1 } }, recenter?: () => View | void,
  action = viewportZoomAction,
): View {
  let v = from;
  const view: ViewApi = {
    get: () => v, set: (next) => { v = next; }, hostSize: () => HOST, contentBounds: () => content,
    ...(recenter ? { recenter } : {}),
  };
  const invoker = action.invoker;
  if (invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
  invoker.run({ view }, { kind: 'fit' });
  return v;
}

/** The world rect `v` shows over {@link HOST}. */
const shown = (v: View) => ({ x: v.x, y: v.y, width: HOST.width / v.scale.x, height: HOST.height / v.scale.y });

describe("viewport.zoom's fit", () => {
  it('shows all of the content, centered, at the zoom that fills one axis', () => {
    const content = { x: 100, y: 50, width: 200, height: 50 };
    const v = fitView(content);
    const s = shown(v);
    expect(s.x).toBeLessThanOrEqual(content.x);
    expect(s.y).toBeLessThanOrEqual(content.y);
    expect(s.x + s.width).toBeGreaterThanOrEqual(content.x + content.width);
    expect(s.y + s.height).toBeGreaterThanOrEqual(content.y + content.height);
    expect(s.x + s.width / 2).toBeCloseTo(200);
    expect(s.y + s.height / 2).toBeCloseTo(75);
    expect(v.scale.x).toBeGreaterThan(1);
  });

  it('holds the fit to the axis zoom is held to, the other keeping its scale and translation', () => {
    const from = { x: 7, y: 8, scale: { x: 1, y: 3 } };
    const content = { x: 100, y: 50, width: 200, height: 50 };
    const vx = fitView(content, from, undefined, createViewportZoomAction({ axis: 'x' }));
    expect(vx.y).toBe(8);
    expect(vx.scale.y).toBe(3);
    const sx = shown(vx);
    expect(sx.x + sx.width / 2).toBeCloseTo(200);
    expect(vx.scale.x).toBeCloseTo((HOST.width - 32) / 200);
    const vy = fitView(content, from, undefined, createViewportZoomAction({ axis: 'y' }));
    expect(vy.x).toBe(7);
    expect(vy.scale.x).toBe(1);
    expect(vy.scale.y).toBeCloseTo((HOST.height - 32) / 50);
  });

  it('centers content with no extent on the held axis at its current scale', () => {
    const from = { x: 7, y: 8, scale: { x: 2, y: 3 } };
    const v = fitView({ x: 40, y: 0, width: 0, height: 100 }, from, undefined, createViewportZoomAction({ axis: 'x' }));
    expect(v.scale).toEqual({ x: 2, y: 3 });
    expect(v.y).toBe(8);
    expect(v.x + HOST.width / 2 / 2).toBeCloseTo(40);
  });

  it('fits a lone horizontal line along its length', () => {
    const v = fitView({ x: 0, y: 10, width: 100, height: 0 });
    const s = shown(v);
    expect(s.x).toBeLessThanOrEqual(0);
    expect(s.x + s.width).toBeGreaterThanOrEqual(100);
    expect(s.y + s.height / 2).toBeCloseTo(10);
    expect(Number.isFinite(v.scale.x)).toBe(true);
  });

  it('goes to the view Cmd-0 gives for content with no extent', () => {
    const from = { x: 7, y: 8, scale: { x: 2, y: 2 } };
    expect(fitView({ x: 30, y: 40, width: 0, height: 0 }, from)).toEqual(HOME_VIEW);
    expect(fitView(null, from)).toEqual(HOME_VIEW);
  });

  it("goes to the owner's recenter view for empty content, as Cmd-0 does", () => {
    const home = { x: -50, y: -20, scale: { x: 0.5, y: 0.5 } };
    expect(fitView(null, { x: 7, y: 8, scale: { x: 2, y: 2 } }, () => home)).toBe(home);
  });

  it('is bound to Cmd-Alt-0 by the key the 0 is on, whatever character Alt makes of it', () => {
    const bindings = viewportZoomAction.defaultBinding as Array<{ spec: Parameters<typeof matchSpec>[1]; opts: { params: { kind: string } } }>;
    const press = { kind: 'key', key: 'º', code: 'Digit0', altKey: true, metaKey: true, ctrlKey: false, shiftKey: false } as InputEvent;
    expect(bindings.filter((b) => matchSpec(press, b.spec, true)).map((b) => b.opts.params.kind)).toEqual(['fit']);
  });
});

describe("viewport.zoom's fit with nothing to fit, held to an axis", () => {
  const from = { x: 7, y: 8, scale: { x: 2, y: 3 } };

  it('goes to the reset view along the zoomed axis only', () => {
    expect(fitView(null, from, undefined, createViewportZoomAction({ axis: 'x' })))
      .toEqual({ x: HOME_VIEW.x, y: 8, scale: { x: HOME_VIEW.scale.x, y: 3 } });
    expect(fitView(null, from, undefined, createViewportZoomAction({ axis: 'y' })))
      .toEqual({ x: 7, y: HOME_VIEW.y, scale: { x: 2, y: HOME_VIEW.scale.y } });
  });

  it("holds an owner's recenter view to the zoomed axis too", () => {
    const home = { x: -50, y: -20, scale: { x: 0.5, y: 0.5 } };
    expect(fitView(null, from, () => home, createViewportZoomAction({ axis: 'x' })))
      .toEqual({ x: -50, y: 8, scale: { x: 0.5, y: 3 } });
  });
});

describe("viewport.zoom's fit held to an axis, read from the drawn box", () => {
  const from = { x: 7, y: 8, scale: { x: 2, y: 3 } };
  // A vertical line turned 90° about its center draws from (50, 50) to (150, 50).
  const turned = { x: 100, y: 0, width: 0, height: 100, rotation: Math.PI / 2 };

  it('fits a turned line along the axis it now lies on', () => {
    const v = fitView(turned, from, undefined, createViewportZoomAction({ axis: 'x' }));
    expect(v.scale.x).toBeCloseTo((HOST.width - 32) / 100);
    expect(v.scale.y).toBe(3);
    expect(v.y).toBe(8);
    const s = shown(v);
    expect(s.x + s.width / 2).toBeCloseTo(100);
  });

  it('centers a turned line on the axis it has no drawn extent on, at the current scale', () => {
    const v = fitView(turned, from, undefined, createViewportZoomAction({ axis: 'y' }));
    expect(v.scale).toEqual({ x: 2, y: 3 });
    expect(v.x).toBe(7);
    expect(v.y + HOST.height / 2 / 3).toBeCloseTo(50);
  });

  it('leaves the camera alone while the host has no area', () => {
    for (const [content, axis] of [
      [{ x: 0, y: 10, width: 100, height: 0 }, 'y'],
      [{ x: 40, y: 0, width: 0, height: 100 }, 'x'],
    ] as const) {
      let v: View = from;
      const set: View[] = [];
      const view: ViewApi = {
        get: () => v, set: (next) => { set.push(next); v = next; },
        hostSize: () => ({ width: 400, height: 0 }), contentBounds: () => content,
      };
      const invoker = createViewportZoomAction({ axis }).invoker;
      if (invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
      invoker.run({ view }, { kind: 'fit' });
      expect(set).toEqual([]);
      expect(v).toBe(from);
    }
  });
});
