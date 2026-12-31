import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { boundsOfPath, PathBuilder, type Path } from '@weasel-js/geom';
import { solid, type Stroke } from '@weasel-js/paint';
import { outlineLayer } from '../StrokeWidthLabDemo';

type Data = { path?: Path; stroke?: Stroke; fill?: null };
const LINE = asNodeId('line');
const POSE: RectPose = { x: 0, y: 0, width: 100, height: 0 };

function scene() {
  return createScene<Data, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [{
      id: LINE, kind: 'mark', layer: 'default', parent: null, pose: POSE,
      data: { path: new PathBuilder().moveTo(0, 0).lineTo(100, 0).build(), fill: null, stroke: { paint: solid('#000000'), width: 10, cap: 'butt' } },
    }],
  });
}

const outlineBounds = (s: ReturnType<typeof scene>) => {
  const [cmd] = outlineLayer(s).draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 300 } as never);
  return boundsOfPath((cmd as { path: Path }).path);
};

describe('StrokeWidthLabDemo outline', () => {
  it('outlines a stroke as a gesture previews it, and as stored once the preview is gone', () => {
    const s = scene();
    expect(outlineBounds(s).height).toBeCloseTo(10);
    s.overrides.set(LINE, { data: (d) => ({ ...d, stroke: { ...d.stroke!, width: 30 } }) });
    expect(outlineBounds(s).height).toBeCloseTo(30);
    s.overrides.clearAll();
    expect(outlineBounds(s).height).toBeCloseTo(10);
  });

  it('outlines a stroke where its shown pose puts it', () => {
    const s = scene();
    s.overrides.set(LINE, { pose: { ...POSE, x: 50, y: 40 } });
    expect(outlineBounds(s)).toMatchObject({ x: 50 });
    expect(outlineBounds(s).y).toBeCloseTo(35);
  });
});
