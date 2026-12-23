/** The overlay is cut where the canvas cuts the node it edits: by its containers' clips, wherever they are painted. */
import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, IDENTITY_POSE_COMPOSITION, type RectPose } from '@weasel-js/core';
import { pathContainsPoint, pathFromD } from '@weasel-js/geom';
import { withTextPainter } from '../testing/textPainter';
import { overlayClipOf } from './overlayClip';

withTextPainter();

const CANVAS = { x: 0, y: 0, width: 1000, height: 1000 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

type Group = { id: string; pose: RectPose; layer?: string };

/** The cut on a text in `groups`, each inside the one before and clipping to its box. */
function clipIn(groups: Group[], view = VIEW, canvas: typeof CANVAS | null = CANVAS, layers: object[] = [{ id: 'main' }]) {
  const scene = createScene<unknown, string, RectPose>({ systemLayers: layers as never, composition: IDENTITY_POSE_COMPOSITION });
  groups.forEach((g, i) => scene.add({
    id: asNodeId(g.id), kind: 'group', layer: g.layer ?? 'main', clip: 'outline', pose: g.pose, data: null,
    parent: i === 0 ? null : asNodeId(groups[i - 1]!.id),
  } as never));
  scene.add({
    id: asNodeId('t'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 900, height: 900 }, data: { text: 'hi' },
    parent: groups.length > 0 ? asNodeId(groups[groups.length - 1]!.id) : null,
  } as never);
  return { scene, clip: overlayClipOf(scene, scene.get(asNodeId('t'))!, view, canvas ?? undefined) };
}

/** Whether container pixel `(x, y)` is left by `clip`. */
function shows(clip: ReturnType<typeof clipIn>['clip'], x: number, y: number): boolean {
  if (!clip) return true;
  const inBox = x >= clip.x && x <= clip.x + clip.width && y >= clip.y && y <= clip.y + clip.height;
  const d = clip.clipPath?.match(/"(.*)"/)?.[1];
  return inBox && (d === undefined || pathContainsPoint(pathFromD(d), x - clip.x, y - clip.y));
}

describe('overlayClipOf', () => {
  it('is the canvas for a node nothing clips', () => {
    expect(clipIn([]).clip).toEqual(CANVAS);
    expect(clipIn([], VIEW, null).clip).toBeNull();
  });

  it('cuts to a box, and to what nested boxes share, through the view', () => {
    const outer = { id: 'a', pose: { x: 100, y: 100, width: 200, height: 200 } };
    const inner = { id: 'b', pose: { x: 250, y: 50, width: 200, height: 100 } };
    expect(clipIn([outer]).clip).toEqual({ x: 100, y: 100, width: 200, height: 200 });
    expect(clipIn([outer, inner]).clip).toEqual({ x: 250, y: 100, width: 50, height: 50 });
    const zoomed = { x: 50, y: 50, scale: { x: 2, y: 2 } };
    expect(clipIn([outer], zoomed, { ...CANVAS, x: 10, y: 20 }).clip).toEqual({ x: 110, y: 120, width: 400, height: 400 });
    expect(clipIn([outer, { id: 'b', pose: { x: 500, y: 500, width: 10, height: 10 } }]).clip).toMatchObject({ width: 0, height: 0 });
  });

  it('cuts to a turned box, alone and with another', () => {
    const turned = { id: 'a', pose: { x: 100, y: 100, width: 100, height: 100, rotation: Math.PI / 4 } };
    const { clip } = clipIn([turned]);
    expect(shows(clip, 150, 85)).toBe(true);
    expect(shows(clip, 105, 105)).toBe(false);
    const both = clipIn([turned, { id: 'b', pose: { x: 150, y: 100, width: 100, height: 100, rotation: Math.PI / 4 } }]).clip;
    expect(shows(both, 175, 150)).toBe(true);
    expect(shows(both, 110, 150)).toBe(false);
    expect(shows(both, 175, 100)).toBe(false);
  });

  it('shows nothing where two turned boxes do not meet', () => {
    const turned = (id: string, x: number) => ({ id, pose: { x, y: 100, width: 50, height: 50, rotation: Math.PI / 4 } });
    expect(clipIn([turned('a', 100), turned('b', 400)]).clip).toMatchObject({ width: 0 });
  });

  it("puts a container's clip where its own layer is drawn", () => {
    const layers = [{ id: 'far', parallax: { pan: 0 } }, { id: 'main' }];
    const { clip } = clipIn([{ id: 'a', layer: 'far', pose: { x: 100, y: 100, width: 50, height: 50 } }], { ...VIEW, x: 70 }, CANVAS, layers);
    expect(clip).toEqual({ x: 100, y: 100, width: 50, height: 50 });
  });

  it('leaves a hidden node uncut, whose text an effect shows elsewhere', () => {
    const { scene } = clipIn([{ id: 'a', pose: { x: 100, y: 100, width: 50, height: 50 } }]);
    scene.setHidden(asNodeId('t'), true);
    expect(overlayClipOf(scene, scene.get(asNodeId('t'))!, VIEW, CANVAS)).toEqual(CANVAS);
  });
});
