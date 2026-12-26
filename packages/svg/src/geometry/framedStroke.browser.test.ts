/**
 * A kit path under a skewed pose, exported to SVG, as Chromium draws it: its stroke stretched with
 * the path, as the canvas strokes it in the pose's frame, both when first written and after reading
 * the export back and writing it again. The canvas's stroke is its outline (`strokeToPath`), drawn
 * filled, so the comparison needs no canvas renderer.
 */
import { describe, expect, it } from 'vitest';
import { pathFromD, transformPath, type Path } from '@weasel-js/core';
import { pathInPoseBox, poseFrameOf, type PoseLinear } from '@weasel-js/geom';
import { strokeToPath } from '@weasel-js/stroke';
import type { Stroke } from '@weasel-js/paint';
import { parseSvg, serializeSvg, svgBoundsOf, svgLeafFromKit, svgNodesToKitDrafts, type SvgDraftPose, type SvgNode } from '../index';

const BLUE = { kind: 'solid' as const, color: '#0000ff' };
const POSE = { x: 10, y: 20, width: 60, height: 25, transform: [1, 0, 0.8, 3] as PoseLinear };
const DATA = { path: pathFromD('M0 0 L60 0 L60 25'), fill: null, stroke: { paint: BLUE, width: 6, cap: 'round' as const } };
const SCALE = 4;

/** What the canvas fills for a stroke drawn at `pose`, in its pose's frame. */
function canvasStroke(pose: SvgDraftPose, data: { path: Path; stroke: Stroke }): Path {
  const frame = poseFrameOf(pose)!;
  return strokeToPath(transformPath(pathInPoseBox(data.path, pose), frame), data.stroke, { frame });
}

const canvas: SvgNode = { kind: 'path', path: canvasStroke(POSE, DATA), fill: BLUE };
const b = svgBoundsOf([canvas]);
const VIEW = { x: b.x - 5, y: b.y - 5, width: b.width + 10, height: b.height + 10 };
const W = Math.ceil(VIEW.width * SCALE);
const H = Math.ceil(VIEW.height * SCALE);

/** Each pixel's alpha, 0–255, as the browser draws `nodes`. */
async function alphas(nodes: SvgNode[]): Promise<Uint8ClampedArray> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serializeSvg(nodes, { viewBox: VIEW, width: W, height: H }))}`;
  await img.decode();
  const el = document.createElement('canvas');
  el.width = W;
  el.height = H;
  const ctx = el.getContext('2d')!;
  ctx.drawImage(img, 0, 0, W, H);
  return ctx.getImageData(0, 0, W, H).data.filter((_, i) => i % 4 === 3);
}

/** The share of the pixels either draws strongly that the two disagree on. */
function mismatch(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let inked = 0;
  let off = 0;
  for (let i = 0; i < a.length; i++) {
    const ia = a[i]! > 128;
    const ib = b[i]! > 128;
    if (ia || ib) inked++;
    if (ia !== ib) off++;
  }
  return off / Math.max(1, inked);
}

describe('a kit path under a skew, through SVG, in a browser', () => {
  it('draws its stroke stretched as the canvas does, before and after a round trip', async () => {
    const want = await alphas([canvas]);
    const written = svgLeafFromKit(DATA, POSE)!;
    expect(mismatch(want, await alphas([written]))).toBeLessThan(0.03);

    const leaf = svgNodesToKitDrafts(parseSvg(serializeSvg([written])), () => 'x').find((d) => d.kind === 'mark')!;
    const again = svgLeafFromKit(leaf.data as typeof DATA, leaf.pose)!;
    expect(mismatch(want, await alphas([again]))).toBeLessThan(0.03);
  });
});
