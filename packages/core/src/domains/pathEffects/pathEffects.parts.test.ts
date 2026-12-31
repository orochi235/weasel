/**
 * An effect over a source painted in parts, a tween: each output keeps its part's paint, and the parts deform about
 * the whole source's frame rather than each its own.
 */
import { describe, expect, it } from 'vitest';
import { boundsOfPath, puckerBloatPath, rectPath } from '@weasel-js/geom';
import { derivedPartsOf } from 'core/scene/derived/derivedParts';
import { effectivePose } from 'core/scene/posing/effectivePose';
import { pathEffectNode } from 'core/scene/pathEffects/derive';
import type { PathEffect } from 'core/scene/pathEffects/effects';
import { createScene } from 'core/scene/scene';
import { asNodeId, type AddNodeSpec, type RectPose } from 'core/scene/types';
import { sceneDerivedPathOf } from 'canvas/nodeDraw/derivedPath';
import { PATH_EFFECT_DERIVATIONS, withPathEffectsRegistry } from './index';

const A = asNodeId('a');
const B = asNodeId('b');
const TWEEN = asNodeId('tween');
const FX = asNodeId('fx');
const BLUE = { paint: { kind: 'solid', color: '#00f' } };
const RED = { paint: { kind: 'solid', color: '#f00' } };

const leaf = (id: string, pose: RectPose, fill: unknown): AddNodeSpec<unknown, 'main', RectPose> => ({
  id: asNodeId(id), kind: 'mark', layer: 'main', pose, data: { path: rectPath(0, 0, pose.width, pose.height), fill },
});

function over(effect: PathEffect) {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    registry: withPathEffectsRegistry(),
    initial: [
      leaf('a', { x: 0, y: 0, width: 10, height: 10 }, BLUE),
      leaf('b', { x: 200, y: 0, width: 10, height: 10 }, RED),
      { ...pathEffectNode({ kind: 'tween', steps: 3, rotate: false }, [A, B], 'main', PATH_EFFECT_DERIVATIONS), id: TWEEN },
      { ...pathEffectNode(effect, [TWEEN], 'main', PATH_EFFECT_DERIVATIONS), id: FX },
    ],
  });
  const parts = (id: typeof FX) => {
    effectivePose(scene, scene.get(id)!);
    return derivedPartsOf(sceneDerivedPathOf(scene)(scene.get(id)!)) ?? [];
  };
  return { tween: parts(TWEEN), fx: parts(FX) };
}

describe('an effect over a tween', () => {
  it('roughens each step in its own paint', () => {
    const { tween, fx } = over({ kind: 'roughen', size: 1, detail: 2 });
    expect(tween).toHaveLength(3);
    expect(fx.map((p) => p.fill)).toEqual(tween.map((p) => p.fill));
    expect(new Set(fx.map((p) => JSON.stringify(p.fill))).size).toBe(3);
  });

  it('puckers every step about the whole tween\'s middle, as one shape', () => {
    const { tween, fx } = over({ kind: 'puckerBloat', amount: 0.5 });
    const b = boundsOfPath(sceneWorld(tween));
    const center = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    expect(fx).toHaveLength(3);
    expect(boundsOfPath(fx[0]!.path)).toEqual(boundsOfPath(puckerBloatPath(tween[0]!.path, { amount: 0.5, center })));
  });
});

/** The tween's parts as one outline: their bounds are the whole's. */
function sceneWorld(parts: readonly { path: Parameters<typeof boundsOfPath>[0] }[]) {
  const boxes = parts.map((p) => boundsOfPath(p.path));
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.width));
  const y1 = Math.max(...boxes.map((b) => b.y + b.height));
  return rectPath(x0, y0, x1 - x0, y1 - y0);
}
