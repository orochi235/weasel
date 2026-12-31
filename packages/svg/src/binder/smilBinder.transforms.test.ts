import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, worldPoseOf, type PoseComposition, type RectPose } from '@weasel-js/core';
import { boundsOfPath, type Path } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

const doc = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

/** `body` parsed, drafted into a scene and bound; `xAt(ms)` is where rect `r` is shown with the clip seeked there. */
function play(body: string) {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const parsed = parseSvg(doc(body));
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
  const id = drafts.find((d) => d.source === 'r')!.id as NodeId;
  const rest = scene.get(id)!.pose.x;
  const xAt = (ms: number) => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
    return ((scene.overrides.read(id)?.pose as RectPose | undefined) ?? scene.get(id)!.pose).x - rest;
  };
  return { xAt, parsed };
}

describe('svgClipBinder on SMIL transforms against the element\'s own', () => {
  it('moves a by-only translate by its by from where the element stands', () => {
    const { xAt } = play('<rect id="r" width="10" height="10"><animateTransform attributeName="transform" type="translate" by="20 0" dur="1s" fill="freeze"/></rect>');
    expect(xAt(500)).toBeCloseTo(10, 5);
    expect(xAt(1500)).toBeCloseTo(20, 5);
  });

  it('moves a to-only translate from the element\'s own translate', () => {
    const { xAt } = play('<rect id="r" width="10" height="10" transform="translate(20 0)"><animateTransform attributeName="transform" type="translate" to="40 0" dur="1s" fill="freeze"/></rect>');
    expect(xAt(500)).toBeCloseTo(10, 5);
    expect(xAt(1500)).toBeCloseTo(20, 5);
  });

  it('lets go at its end without freeze, back to the element\'s own transform', () => {
    const { xAt, parsed } = play('<rect id="r" width="10" height="10" transform="translate(10 0)"><animateTransform attributeName="transform" type="translate" from="10" to="50" dur="1s"/></rect>');
    expect(xAt(500)).toBeCloseTo(20, 5);
    expect(xAt(1500)).toBeCloseTo(0, 5);
    expect(parsed.warnings.filter((w) => w.includes('holds its last value'))).toEqual([]);
  });

  it('plays a finite repeat through its looped passes and its cut last one, then lets go', () => {
    const { xAt } = play('<rect id="r" width="10" height="10"><animateTransform attributeName="transform" type="translate" from="0" to="10" begin="1s" dur="1s" repeatCount="2.5"/></rect>');
    expect([500, 1500, 2500, 3250, 4000].map((t) => xAt(t))).toEqual([0, 5, 5, 2.5, 0].map((x) => expect.closeTo(x, 5)));
  });

  it('holds the last value of a whole number of repeats where it freezes', () => {
    const { xAt } = play('<rect id="r" width="10" height="10"><animateTransform attributeName="transform" type="translate" from="0" to="10" dur="1s" repeatCount="3" fill="freeze"/></rect>');
    expect([2500, 3500].map((t) => xAt(t))).toEqual([5, 10].map((x) => expect.closeTo(x, 5)));
  });
});


describe('svgClipBinder on a singular transform of its own', () => {
  it('draws nothing at rest under scale(0), and the whole shape at a sample of scale(1)', () => {
    let clock = 0;
    const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
    const parsed = parseSvg(doc('<rect id="r" x="10" y="10" width="10" height="10" transform="scale(0)">'
      + '<animateTransform attributeName="transform" type="scale" from="0" to="1" dur="1s" fill="freeze"/></rect>'
      + '<rect width="1" height="1"><animate attributeName="x" from="0" to="1" dur="2s"/></rect>'));
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
    const id = drafts.find((d) => d.source === 'r')!.id as NodeId;
    const boundsAt = (ms: number) => {
      timeline.seek(ms);
      clock += 16;
      hosted.tick(clock);
      const path = scene.overrides.read(id)?.path ?? (scene.get(id)!.data as { path: Path }).path;
      return boundsOfPath(path);
    };
    expect(boundsOfPath((scene.get(id)!.data as { path: Path }).path)).toMatchObject({ width: 0, height: 0 });
    expect(boundsAt(500)).toMatchObject({ x: 5, y: 5, width: 5, height: 5 });
    expect(boundsAt(1500)).toMatchObject({ x: 10, y: 10, width: 10, height: 10 });
  });
});

describe('svgClipBinder on a group whose own transform is singular', () => {
  it('scales the group\'s shapes out of scale(0), and commits them at full size', () => {
    let clock = 0;
    const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
    const parsed = parseSvg(doc('<g id="g" transform="translate(5 0) scale(0)">'
      + '<animateTransform attributeName="transform" type="scale" from="0" to="1" dur="1s" fill="freeze"/>'
      + '<rect id="a" x="10" y="10" width="10" height="10"/><g transform="translate(20 0)"><rect id="b" width="4" height="4" transform="scale(2)"/></g></g>'));
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
    /** Where shape `source` is drawn at `ms`, in the document: a shown path in its group's frame, else its pose. */
    const boundsAt = (source: string, ms: number) => {
      timeline.seek(ms);
      clock += 16;
      hosted.tick(clock);
      const draft = drafts.find((d) => d.source === source)!;
      const shown = scene.overrides.read(draft.id as NodeId)?.path;
      if (!shown) return worldPoseOf(scene, draft.id as NodeId, 'document');
      const b = boundsOfPath(shown);
      const frame = worldPoseOf(scene, draft.parentId as NodeId, 'document')!;
      return { ...b, x: b.x + frame.x, y: b.y + frame.y };
    };
    // The scale animation replaces the group's whole transform, translate(5 0) with it.
    expect(boundsAt('a', 500)).toMatchObject({ x: 5, y: 5, width: 5, height: 5 });
    expect(boundsAt('b', 500)).toMatchObject({ x: 10, y: 0, width: 4, height: 4 });
    expect(boundsAt('a', 1500)).toMatchObject({ x: 10, y: 10, width: 10, height: 10 });
    expect(boundsAt('b', 1500)).toMatchObject({ x: 20, y: 0, width: 8, height: 8 });
  });
});

describe('the shape a singular transform keeps for its samples', () => {
  it('keeps the shape\'s evenodd fill rule', () => {
    const parsed = parseSvg(doc('<path id="p" fill-rule="evenodd" d="M0 0H10V10H0Z M2 2H8V8H2Z" transform="scale(0)">'
      + '<animateTransform attributeName="transform" type="scale" from="0" to="1" dur="1s"/></path>'));
    const unbaked = parsed.animatedTransforms?.p?.unbaked;
    expect(unbaked?.kind === 'polygon' && unbaked.fillRule).toBe('evenodd');
  });
});

describe('svgClipBinder on several animateTransforms of one element', () => {
  it('stacks only the animations the clip took', () => {
    const { xAt, parsed } = play('<rect id="r" width="10" height="10" transform="translate(10 0)">'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="20" dur="1s" additive="sum" fill="freeze"/>'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="5" dur="1s" begin="click"/></rect>');
    expect(xAt(500)).toBeCloseTo(10, 5);
    expect(parsed.animatedTransforms?.r.stack).toEqual([{ type: 'translate', sum: true }]);
  });

  it('gives each of one type its own track and its own additive mode', () => {
    const { xAt, parsed } = play('<rect id="r" width="10" height="10" transform="translate(10 0)">'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="20" dur="1s" fill="freeze"/>'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="4" begin="2s" dur="1s" additive="sum" fill="freeze"/></rect>');
    expect((parsed.clip?.tracks ?? []).map((t) => (t as { target?: string }).target)).toEqual(['r.transform.translate', 'r.transform.translate.2']);
    expect(xAt(500)).toBeCloseTo(0, 5);
    expect(xAt(2500)).toBeCloseTo(12, 5);
  });
});

describe('svgClipBinder on a clipped group\'s transform', () => {
  it('moves the group\'s clip with the artwork it clips', () => {
    const parsed = parseSvg(doc('<clipPath id="c"><rect width="20" height="20"/></clipPath>'
      + '<g id="g" clip-path="url(#c)"><rect id="r" width="10" height="10"/>'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="100" dur="1s"/></g>'));
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const target = svgClipBinder(scene, parsed, drafts).target!('g.transform.translate')!;
    const clip = drafts.find((d) => d.clip === 'outline')!.id as NodeId;
    const leaf = drafts.find((d) => d.source === 'r')!.id as NodeId;
    const worldX = (id: NodeId) => worldPoseOf(scene, id, 'document')!.x;
    const [clipX, leafX] = [worldX(clip), worldX(leaf)];
    target.commit([100, 0]);
    expect(worldX(clip)).toBeCloseTo(clipX + 100, 5);
    expect(worldX(leaf)).toBeCloseTo(leafX + 100, 5);
  });
});

describe('svgClipBinder on a transform whose leaf is edited after binding', () => {
  it('keeps the edit under every change it commits after', () => {
    const parsed = parseSvg(doc('<rect id="r" width="10" height="10"><animateTransform attributeName="transform" type="translate" from="0" to="10" dur="1s"/></rect>'));
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const target = svgClipBinder(scene, parsed, drafts).target!('r.transform.translate')!;
    const id = drafts.find((d) => d.source === 'r')!.id as NodeId;
    const { x } = scene.get(id)!.pose;
    scene.setPose(id, { ...scene.get(id)!.pose, width: 30 });
    target.commit([5, 0]);
    expect(scene.get(id)!.pose).toMatchObject({ width: 30 });
    scene.setPose(id, { ...scene.get(id)!.pose, height: 40 });
    target.commit([8, 0]);
    expect(scene.get(id)!.pose).toMatchObject({ width: 30, height: 40 });
    expect(scene.get(id)!.pose.x).toBeCloseTo(x + 8, 5);
  });
});

describe('svgClipBinder on replacing animateTransforms that begin at different times', () => {
  it('gives the later begin priority, whatever their document order', () => {
    const { xAt, parsed } = play('<rect id="r" width="10" height="10">'
      + '<animateTransform attributeName="transform" type="translate" from="20 0" to="20 0" begin="2s" dur="2s"/>'
      + '<animateTransform attributeName="transform" type="scale" from="2" to="2" dur="5s"/></rect>');
    expect(parsed.animatedTransforms?.r.stack).toEqual([{ type: 'scale', sum: false }, { type: 'translate', sum: false }]);
    expect(xAt(2500)).toBeCloseTo(20, 5);
  });

  it('numbers the keys of one type in that order', () => {
    const { parsed } = play('<rect id="r" width="10" height="10">'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="20" begin="2s" dur="1s"/>'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="4" dur="1s"/></rect>');
    expect((parsed.clip?.tracks ?? []).map((t) => [(t as { label?: string }).label, (t as { target?: string }).target]))
      .toEqual([[expect.any(String), 'r.transform.translate.2'], [expect.any(String), 'r.transform.translate']]);
  });
});

describe('svgClipBinder on a transform whose leaves are deleted', () => {
  it('commits to the leaves still in the scene, past a deleted one', () => {
    const parsed = parseSvg(doc('<g id="g"><rect id="a" width="10" height="10"/><rect id="b" width="10" height="10"/>'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="10" dur="1s"/></g>'));
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const target = svgClipBinder(scene, parsed, drafts).target!('g.transform.translate')!;
    const [a, b] = ['a', 'b'].map((s) => drafts.find((d) => d.source === s)!.id as NodeId);
    const x = scene.get(b)!.pose.x;
    scene.remove(a);
    expect(() => target.commit([5, 0])).not.toThrow();
    expect(scene.get(b)!.pose.x).toBeCloseTo(x + 5);
  });

  it('shows the leaves still in the scene as it plays, past a deleted one', () => {
    let clock = 0;
    const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
    const parsed = parseSvg(doc('<g id="g"><rect id="a" width="10" height="10"/><rect id="b" width="10" height="10"/>'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="10" dur="1s"/></g>'));
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
    const [a, b] = ['a', 'b'].map((s) => drafts.find((d) => d.source === s)!.id as NodeId);
    const x = scene.get(b)!.pose.x;
    timeline.seek(100);
    clock += 16;
    hosted.tick(clock);
    scene.remove(a);
    timeline.seek(500);
    clock += 16;
    expect(() => hosted.tick(clock)).not.toThrow();
    expect((scene.overrides.read(b)!.pose as RectPose).x).toBeCloseTo(x + 5);
  });
});
