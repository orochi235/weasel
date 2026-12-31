/**
 * A view's `snap` dep tells the surface's which view a gesture runs in, so a
 * host with several cameras casts it through the one it was drawn in.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { DepRegistryProvider, useDepSource } from '@weasel-js/routing/react';
import { CanvasView } from './CanvasView';
import { ViewInputsProvider } from './viewInputs';
import { ViewRegistryProvider, useOptionalViewRegistry, type ViewRegistry } from './viewRegistry';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { createBareSnapSession } from 'domains/snap/session2d';
import type { SnapBegin, SnapDep } from 'interactions/actions/depTypes/snapDep';
import { useOptionalDepRegistry } from '@weasel-js/routing/react';
import { createScene } from 'core/scene/scene';
import { createSnapOutcomeStore } from 'domains/snap/outcomeStore';
import type { SnapSource } from 'domains/snap/types';
import type { DrawnBoxes } from 'interactions/actions/targets/drawnBoxes';
import type { View } from 'core/viewport/view';
import { useSnapDepSource } from '../deps/snap';

const PANEL = { x: 100, y: 0, width: 100, height: 100 };

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
});

function setup(own?: SnapDep) {
  const asked: SnapBegin[] = [];
  const surface: SnapDep = { begin: (req) => { asked.push(req); return createBareSnapSession(req); } };
  let registry!: ViewRegistry;
  function Probe() {
    const r = useOptionalViewRegistry();
    useEffect(() => { registry = r!; });
    useDepSource('snap', () => surface);
    return null;
  }
  const inputs = {
    adapter: undefined,
    geometry: AUTO_POSE_DESCRIPTOR as never,
    selectionApi: { current: [], get: () => [], set: () => {} } as never,
  };
  render(
    <DepRegistryProvider>
      <ViewRegistryProvider>
        <ViewInputsProvider value={inputs as never}>
          <Probe />
          <CanvasView id="panel" bounds={PANEL} {...(own ? { deps: { snap: own } } : {})} />
        </ViewInputsProvider>
      </ViewRegistryProvider>
    </DepRegistryProvider>,
  );
  return { asked, snap: () => registry.list()[0]!.target.deps!().snap! };
}

describe('CanvasView snap dep', () => {
  it('names the view on a gesture that names none', () => {
    const t = setup();
    t.snap().begin({ gesture: 'move', press: { x: 0, y: 0 } });
    expect(t.asked.map((r) => r.viewId)).toEqual(['panel']);
  });

  it('leaves a view the gesture names, and a snap dep the view brings, alone', () => {
    const t = setup();
    t.snap().begin({ gesture: 'move', press: { x: 0, y: 0 }, viewId: null });
    expect(t.asked.map((r) => r.viewId)).toEqual([null]);

    const own: SnapDep = { begin: createBareSnapSession };
    expect(setup(own).snap()).toBe(own);
  });
});

describe("a 2D canvas's snap dep", () => {
  it('measures reach through the camera of the view the gesture names', () => {
    // 2 world units: 2px through the surface's camera, 16px through the panel's.
    const target: SnapSource = {
      id: 'target', roles: ['pointer'],
      *collect(q) { for (const p of q.probes) yield { probe: p.id, locus: { at: { x: 2, y: 0 }, dirs: [] } }; },
    };
    let snap!: () => SnapDep;
    function Surface() {
      const viewRef = useRef<View | null>({ x: 0, y: 0, scale: { x: 1, y: 1 } });
      useSnapDepSource(viewRef, {
        scene: createScene({ systemLayers: [{ id: 'main' }] }) as never,
        boxes: () => ({}) as DrawnBoxes, sources: [target], reachPx: 8, omit: ['rotation', 'path'],
      }, createSnapOutcomeStore());
      const deps = useOptionalDepRegistry();
      useEffect(() => { snap = () => deps!.get('snap')!; });
      return null;
    }
    const inputs = {
      adapter: undefined,
      geometry: AUTO_POSE_DESCRIPTOR as never,
      selectionApi: { current: [], get: () => [], set: () => {} } as never,
    };
    render(
      <DepRegistryProvider>
        <ViewRegistryProvider>
          <ViewInputsProvider value={inputs as never}>
            <Surface />
            <CanvasView id="panel" bounds={PANEL} defaultView={{ x: 0, y: 0, scale: { x: 8, y: 8 } }} />
          </ViewInputsProvider>
        </ViewRegistryProvider>
      </DepRegistryProvider>,
    );
    const free = { suspend: false, constrain: false };
    const at = (viewId?: string) => snap().begin({ gesture: 'point', press: { x: 0, y: 0 }, ...(viewId ? { viewId } : {}) })
      .at({ x: 0, y: 0 }, free).held;
    expect(at()).toBe(true);
    expect(at('panel')).toBe(false);
  });
});
