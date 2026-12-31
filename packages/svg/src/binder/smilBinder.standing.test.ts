import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, worldPoseOf, type PoseComposition, type RectPose } from '@weasel-js/core';
import { boundsOfPath } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

const CLIP = '<clipPath id="c"><rect x="1" y="1" width="6" height="6"/></clipPath>';
const DEFS = `<defs><symbol id="two"><rect width="4" height="4"/><rect x="6" width="4" height="4"/></symbol>${CLIP}</defs>`;
const PNG = 'data:image/png;base64,AA==';

function open(svg: string) {
  const parsed = parseSvg(svg);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  return { parsed, scene, drafts, binder: svgClipBinder(scene, parsed, drafts) };
}

const inDoc = (body: string, root = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"${root}>${DEFS}${body}</svg>`;

describe('the node an animated transform moves', () => {
  const move = '<animateTransform attributeName="transform" type="translate" from="0" to="100" dur="1s"/>';
  const KINDS: [string, (clip: string) => string, number][] = [
    ['a shape', (c) => inDoc(`<rect id="e" width="9" height="9"${c}>${move}</rect>`), 1],
    ['a text', (c) => inDoc(`<text id="e" y="9"${c}>Hi${move}</text>`), 1],
    ['an image', (c) => inDoc(`<image id="e" width="9" height="9" href="${PNG}"${c}>${move}</image>`), 1],
    ['a <use> of one shape', (c) => inDoc(`<rect id="r" width="9" height="9"/><use id="e" href="#r" x="3"${c}>${move}</use>`), 1],
    ['a <use> of a clipped shape', (c) => inDoc(`<rect id="r" width="9" height="9" clip-path="url(#c)"/><use id="e" href="#r"${c}>${move}</use>`), 1],
    ['a <use> of several', (c) => inDoc(`<use id="e" href="#two" x="3"${c}>${move}</use>`), 2],
    ['a nested <svg>', (c) => inDoc(`<svg id="e" x="3"${c}><rect width="9" height="9"/><circle r="4"/>${move}</svg>`), 2],
    ['a group', (c) => inDoc(`<g id="e"${c}><rect width="9" height="9"/><circle r="4"/>${move}</g>`), 2],
    ['the root', (c) => inDoc(`<style>@keyframes m{from{transform:translate(0px)}to{transform:translate(100px)}}#e{animation:m 1s forwards}</style><rect width="9" height="9"/><circle r="4"/>`, ` id="e"${c}`), 2],
  ];

  it.each(KINDS.flatMap(([kind, svg, leaves]) => [[kind, svg(''), leaves], [`${kind} with a clip`, svg(' clip-path="url(#c)"'), leaves]] as const))(
    'takes all of %s with it', (_, svg, leaves) => {
      const { parsed, scene, drafts, binder } = open(svg);
      const standing = drafts.find((d) => d.kind === 'group' && d.standsFor === 'e') ?? drafts.find((d) => d.source === 'e')!;
      const under = drafts.filter((d) => {
        for (let at: typeof d | undefined = d; at; at = drafts.find((p) => p.id === at!.parentId)) if (at === standing) return true;
        return false;
      }).filter((d) => d.kind === 'mark' || d.clip);
      expect(under.filter((d) => d.kind === 'mark')).toHaveLength(leaves);
      expect(under.some((d) => d.clip)).toBe(svg.includes('clip-path="url(#c)"'));
      const xs = () => drafts.map((d) => worldPoseOf(scene, d.id as NodeId, 'document')!.x);
      const before = xs();
      const track = parsed.clip!.tracks[0] as { target: string; keys: { value: number[] }[] };
      binder.target!(track.target)!.commit(track.keys.filter((k) => k.value.length > 0).at(-1)!.value as never);
      const after = xs();
      const moved = drafts.filter((_d, i) => Math.abs(after[i]! - before[i]! - 100) < 1e-5);
      const stayed = drafts.filter((_d, i) => Math.abs(after[i]! - before[i]!) < 1e-5);
      expect(moved).toEqual(expect.arrayContaining(under));
      expect(stayed.filter((d) => under.includes(d))).toEqual([]);
    });

  it('adds no group to a document nothing animates', () => {
    expect(parseSvg(inDoc('<use id="e" href="#two"/>', ' id="root"')).nodes.map((n) => n.kind)).toEqual(['path', 'path']);
  });
});

describe('an animated transform that starts singular', () => {
  const grow = '<animateTransform attributeName="transform" type="scale" from="0" to="1" dur="1s" fill="freeze"/>';

  it.each([
    ['a nested <svg>', `<svg id="e" x="10" y="20" transform="scale(0)">${grow}<rect width="8" height="8"/></svg>`],
    ['a <use>', `<use id="e" href="#one" x="10" y="20" transform="scale(0)">${grow}</use>`],
    ['a <use> of a symbol', `<use id="e" href="#sym" x="10" y="20" transform="scale(0)">${grow}</use>`],
    ['a group holding a <use>', `<g id="e" transform="scale(0)">${grow}<use href="#one" x="10" y="20"/></g>`],
    ['a group holding a nested <svg>', `<g id="e" transform="scale(0)">${grow}<svg x="10" y="20"><rect width="8" height="8"/></svg></g>`],
  ])('grows the shapes of %s back where they sit', (_, body) => {
    let clock = 0;
    const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
    const { parsed, scene, drafts, binder } = open(inDoc(`<defs><rect id="one" width="8" height="8"/><symbol id="sym"><rect width="8" height="8"/></symbol></defs>${body}`));
    const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, binder), autoplay: false });
    timeline.seek(500);
    hosted.tick(clock += 16);
    const leaf = drafts.find((d) => d.kind === 'mark')!;
    const shown = boundsOfPath(scene.overrides.read(leaf.id as NodeId)!.path!);
    const frame = leaf.parentId === null ? { x: 0, y: 0 } : worldPoseOf(scene, leaf.parentId as NodeId, 'document')!;
    expect({ ...shown, x: shown.x + frame.x, y: shown.y + frame.y }).toMatchObject({ x: 5, y: 10, width: 4, height: 4 });
    hosted.dispose();
  });
});
