import { describe, expect, it } from 'vitest';
import { bindClip, createTarget, sampleTrack, type SampledTrack } from '@weasel-js/animator';
import { createScene, type PoseComposition, type RectPose } from '@weasel-js/core';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

const doc = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

function bound(body: string, target?: (name: string) => never) {
  const parsed = parseSvg(doc(body));
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  return bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts, target ? { target } : {})).tracks as SampledTrack<unknown>[];
}

describe('svgClipBinder on values that only step', () => {
  it('samples a string track on a target with its own axes', () => {
    const names = ['visible', 'hidden'];
    let value = 'visible';
    const visibility = createTarget<string>({ get: () => value, set: (v) => { value = v; }, axes: { count: 1, to: (v) => [names.indexOf(v)], from: (a) => names[Math.round(a[0])] } });
    const [track] = bound('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="visibility" values="visible;hidden;visible" dur="1s"/>', (() => visibility) as never);
    expect([100, 400, 700, 1000].map((t) => sampleTrack(track, t))).toEqual(['visible', 'hidden', 'visible', 'visible']);
  });

  it('samples a display animation on the display target', () => {
    const [track] = bound('<rect id="r" width="1" height="1"/><animate href="#r" attributeName="display" values="inline;none;inline" dur="1s"/>');
    expect([100, 400, 700].map((t) => sampleTrack(track, t))).toEqual([1, 0, 1]);
  });
});
