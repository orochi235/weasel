import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useViewHelpersForTests as useViewHelpers } from '@weasel-js/core/test-seams';
import { RECT_POSE_DESCRIPTOR } from '@weasel-js/core/engine';
import { asNodeId } from '@weasel-js/core/engine';
import { createCornerResizeAffordance } from '../../chrome/affordances/cornerResize';
import type { FramedRect as Bounds } from '@weasel-js/geom';

/** A view at scale 1, for an affordance asked directly. */
const AT_ONE = { x: 0, y: 0, scale: { x: 1, y: 1 } };

describe('useViewHelpers chrome state', () => {
  // A committed move changes poses in the adapter without changing the
  // selection, the adapter, or the geometry, so nothing the chrome state is
  // memoized on moves. The union the corner handles are built from has to
  // follow the poses anyway.
  it('multi-select handles follow a committed group move', () => {
    const poses: Record<string, Bounds> = {
      a: { x: 0, y: 0, width: 10, height: 10 },
      b: { x: 40, y: 20, width: 10, height: 10 },
    };
    const adapter = { getPose: (id: string) => poses[id] };
    const selection = () => [asNodeId('a'), asNodeId('b')];
    const opts = {
      adapter,
      geometry: RECT_POSE_DESCRIPTOR,
      boundsOf: undefined,
      selection,
      gestureSource: undefined,
      previewPoseExtra: undefined,
    };
    const { result, rerender } = renderHook((o) => useViewHelpers(o), { initialProps: opts });
    const corners = createCornerResizeAffordance();
    const cornerAt = (tag: string) => {
      const r = corners.regions(result.current.helpers.getChromeState(), AT_ONE).find((x) => x.id === `corner-${tag}`);
      return r && r.shape.kind === 'point' ? { x: r.shape.x, y: r.shape.y } : null;
    };

    expect(result.current.helpers.getChromeState().unionBounds).toEqual({ x: 0, y: 0, width: 50, height: 30 });
    const seBefore = cornerAt('max-max');

    poses.a = { x: 100, y: 100, width: 10, height: 10 };
    poses.b = { x: 140, y: 120, width: 10, height: 10 };
    rerender(opts);

    expect(result.current.helpers.getChromeState().unionBounds).toEqual({ x: 100, y: 100, width: 50, height: 30 });
    expect(cornerAt('max-max')).toEqual({ x: seBefore!.x + 100, y: seBefore!.y + 100 });
  });
});

describe('useViewHelpers preview bounds', () => {
  // A node on a parallax plane is previewed at a pose in its plane's world;
  // the surface's `boundsOfPose` is what carries that into the camera's.
  it('boxes a previewed pose through the surface\'s boundsOfPose', () => {
    const adapter = { getPose: () => ({ x: 0, y: 0, width: 10, height: 10 }) };
    const { result } = renderHook(() => useViewHelpers({
      adapter,
      geometry: RECT_POSE_DESCRIPTOR,
      boundsOf: undefined,
      boundsOfPose: (_id: string, p: Bounds) => ({ x: p.x / 2, y: p.y / 2, width: p.width / 2, height: p.height / 2 }),
      selection: () => [asNodeId('a')],
      gestureSource: undefined,
      previewPoseExtra: () => ({ x: 100, y: 40, width: 20, height: 20 }),
    }));
    expect(result.current.helpers.getEffectiveBounds('a')).toEqual({ x: 50, y: 20, width: 10, height: 10 });
  });

  // A previewed pose is stored-frame, as a published override is: a clone
  // under a parent at (130, 290) previews at its offset from that parent.
  it('carries a previewed pose out of the frame it is stored in', () => {
    const at = { x: 130, y: 290 };
    const { result } = renderHook(() => useViewHelpers({
      adapter: {
        getPose: () => ({ x: 0, y: 0, width: 10, height: 10 }),
        worldOfStored: (_id: string, p: Bounds) => ({ ...p, x: p.x + at.x, y: p.y + at.y }),
      },
      geometry: RECT_POSE_DESCRIPTOR,
      boundsOf: undefined,
      selection: () => [asNodeId('a')],
      gestureSource: undefined,
      previewPoseExtra: () => ({ x: 10, y: 0, width: 20, height: 20 }),
    }));
    expect(result.current.helpers.getEffectiveBounds('a')).toEqual({ x: 140, y: 290, width: 20, height: 20 });
    expect(result.current.helpers.getEffectivePose('a')).toEqual({ x: 140, y: 290, width: 20, height: 20 });
  });
});

describe('useViewHelpers in-flight bounds', () => {
  // A move publishes its poses to the scene's overrides and names its ids
  // without a preview pose; the adapter's pose is the effective one. A
  // consumer `boundsOf` answers for the document pose only, so in flight the
  // chrome boxes the effective pose instead.
  const shown = { x: 200, y: 0, width: 10, height: 10 };
  const gestureSource = {
    ids: () => ['a'],
    bounds: () => [],
    subscribe: () => () => {},
    getVersion: () => 1,
    previewSources: () => [],
    overlays: () => [],
  };
  const helpers = () => renderHook(() => useViewHelpers({
    adapter: { getPose: () => shown },
    geometry: RECT_POSE_DESCRIPTOR,
    boundsOf: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    selection: () => [asNodeId('a')],
    gestureSource,
    previewPoseExtra: () => null,
  })).result.current.helpers;

  it('boxes the chrome at the effective pose', () => {
    expect(helpers().getEffectiveBounds('a')).toEqual(shown);
  });

  it('counts the id in the gesture bounds', () => {
    expect(helpers().getGestureBounds()).toEqual(shown);
  });
});

describe('useViewHelpers over nodes', () => {
  const pose = { x: 0, y: 0, width: 100, height: 100 };
  const node = {
    id: 'a', kind: 'mark', layer: 'main', pose,
    data: { shape: 'rect', stroke: { paint: { kind: 'solid', color: '#f00' }, width: { px: 8 } } },
  };
  const helpersWith = (previewPoseExtra: ((id: string) => unknown) | undefined) => renderHook(() => useViewHelpers({
    adapter: { getPose: () => pose },
    geometry: RECT_POSE_DESCRIPTOR,
    boundsOf: undefined,
    nodes: { get: () => node as never },
    getScale: () => ({ x: 2, y: 2 }),
    selection: () => [asNodeId('a')],
    gestureSource: undefined,
    previewPoseExtra,
  })).result.current.helpers;

  it('boxes a stroked node as drawn at the view scale', () => {
    expect(helpersWith(undefined).getEffectiveBounds('a')).toEqual({ x: -2, y: -2, width: 104, height: 104 });
  });

  it('boxes a previewed pose as drawn', () => {
    const preview = () => ({ x: 10, y: 0, width: 100, height: 100 });
    expect(helpersWith(preview).getEffectiveBounds('a')).toEqual({ x: 8, y: -2, width: 104, height: 104 });
  });
});
