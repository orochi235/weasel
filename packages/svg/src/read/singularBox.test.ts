import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, worldPoseOf, type PoseComposition, type RectPose } from '@weasel-js/core';
import { poseFrameOf } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { withTransformsBaked } from '../geometry/bakeTransforms';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose, type SvgNode } from '../index';

const doc = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const BOXES = {
  text: (attrs: string, inner = '') => `<text x="10" y="20" font-size="10" ${attrs}>Hi${inner}</text>`,
  image: (attrs: string, inner = '') => `<image x="10" y="10" width="20" height="10" href="a.png" preserveAspectRatio="none" ${attrs}>${inner}</image>`,
};

describe.each(['text', 'image'] as const)('a <%s> under a transform with no inverse', (kind) => {
  it.each(['scale(0)', 'scale(0 1)'])('draws nothing under %s, and says so', (transform) => {
    const warned = expect.arrayContaining([expect.stringMatching(/singular transform, which draws nothing/)]);
    for (const body of [BOXES[kind](`transform="${transform}"`), `<g transform="${transform}">${BOXES[kind]('')}</g>`]) {
      const parsed = parseSvg(doc(body));
      expect(JSON.stringify(parsed.nodes)).not.toContain(`"kind":"${kind}"`);
      expect(parsed.warnings).toEqual(warned);
      const kept = parseSvg(doc(body), { keepHidden: true });
      expect(JSON.stringify(kept.nodes)).toContain('"hidden":true');
    }
  });

  it('is hidden by a baked group that collapses it', () => {
    const [box] = parseSvg(doc(BOXES[kind](''))).nodes;
    const [baked] = withTransformsBaked([{ kind: 'group', transform: [0, 0, 0, 0, 5, 5], children: [box!] } as SvgNode]);
    expect(JSON.stringify(baked)).toContain('"hidden":true');
  });

  it.each([
    ['its own', (inner: string) => BOXES[kind]('id="r" transform="scale(0)"', inner)],
    ['its group\'s', (inner: string) => `<g id="g" transform="scale(0)">${inner}${BOXES[kind]('id="r"')}</g>`],
  ])('grows to its full size out of %s animated scale(0)', (_name, body) => {
    const grow = '<animateTransform attributeName="transform" type="scale" from="0" to="1" dur="1s" fill="freeze"/>';
    const parsed = parseSvg(doc(`<g transform="translate(5 0) scale(2)">${body(grow)}</g>`));
    const full = parseSvg(doc(`<g transform="translate(5 0) scale(2)">${body('').replace('scale(0)', 'scale(1)')}</g>`));
    const boxOf = (nodes: readonly SvgNode[]): RectPose => {
      const found = nodes[0]!;
      return found.kind === 'group' ? boxOf(found.children) : found as unknown as RectPose;
    };
    const want = boxOf(full.nodes);
    let clock = 0;
    const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
    const draft = drafts.find((d) => d.source === 'r')!;
    const id = draft.id as NodeId;
    const group = draft.parentId === null ? { x: 0, y: 0 } : worldPoseOf(scene, draft.parentId as NodeId, 'document')!;
    const shown = (): RectPose => {
      const pose = (scene.overrides.read(id)?.pose as RectPose | undefined) ?? scene.get(id)!.pose;
      return { ...pose, x: pose.x + group.x, y: pose.y + group.y };
    };
    /** Where the box's corners are drawn, as `[left, top, right, bottom]`. */
    const drawn = (pose: RectPose): number[] => {
      const [a, b, c, d, e, f] = poseFrameOf(pose) ?? [1, 0, 0, 1, 0, 0];
      const at = (x: number, y: number) => [a * x + c * y + e, b * x + d * y + f];
      return [...at(pose.x, pose.y), ...at(pose.x + pose.width, pose.y + pose.height)];
    };
    const at = (ms: number): number[] => {
      timeline.seek(ms);
      clock += 16;
      hosted.tick(clock);
      return drawn(shown());
    };
    const near = (got: number[], expected: number[]) => got.forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 4));
    near(drawn(shown()), [5, 0, 5, 0]);
    near(at(1500), drawn(want));
    near(at(500), drawn(want).map((v, i) => (i % 2 === 0 ? 5 + (v - 5) / 2 : v / 2)));
  });
});
