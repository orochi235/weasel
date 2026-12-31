import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator, type Clip } from '@weasel-js/animator';
import { createScene, nodeAsShown, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type ParseResult, type SvgDraftPose, type SvgNode } from '../index';

type Data = Record<string, unknown>;

const square = (id: string, x: number, stroke = false): SvgNode => ({
  kind: 'path', id, path: { kind: 'rect', x, y: 0, width: 10, height: 10 }, fill: { kind: 'solid', color: '#ff0000' },
  ...(stroke ? { stroke: { paint: { kind: 'solid', color: '#000000' }, width: 2 } } : {}),
});

/** `parsed` drafted into a scene and bound, with a timeline seeked by `at`. */
function play(parsed: Pick<ParseResult, 'nodes' | 'clip' | 'warnings'>) {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed as ParseResult, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const binder = svgClipBinder(scene, parsed, drafts, { trims: hosted.animator.trimOverrides });
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, binder), autoplay: false });
  const at = (ms: number) => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
  };
  const idOf = (source: string) => drafts.find((d) => d.source === source)!.id as NodeId;
  return { scene, at, idOf, trims: hosted.animator.trimOverrides };
}

describe('svgClipBinder, on what a Lottie import binds', () => {
  it('hides a group outside a nested timeline\'s window through <id>.display', () => {
    const clip: Clip = {
      version: 1, duration: 1000,
      tracks: [{ kind: 'timeline', at: 0, window: [200, 600], shown: 'layer.display', timeline: { tracks: [] } }],
    };
    const { scene, at, idOf } = play({ nodes: [{ kind: 'group', id: 'layer', children: [square('a', 0)] }], clip, warnings: [] });
    const alpha = () => scene.overrides.read(idOf('a'))?.alpha ?? 1;
    at(100);
    expect(alpha()).toBe(0);
    at(400);
    expect(alpha()).toBe(1);
    at(800);
    expect(alpha()).toBe(0);
  });

  it('fades through an opacity track inside a nested timeline', () => {
    const clip: Clip = {
      version: 1,
      tracks: [{
        kind: 'timeline', at: 0,
        timeline: { tracks: [{ kind: 'sampled', target: 'g.opacity', keys: [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }] },
      }],
    };
    const { scene, at, idOf } = play({ nodes: [{ kind: 'group', id: 'g', children: [square('a', 0), square('b', 20)] }], clip, warnings: [] });
    at(500);
    const fill = (nodeAsShown(scene.overrides, scene.get(idOf('a'))!).data as { fill: { paint: { opacity?: number } } }).fill.paint;
    expect(fill.opacity).toBeCloseTo(0.5, 5);
  });

  it('moves a stroke\'s trim edges through the trim targets it is given', () => {
    const clip: Clip = { version: 1, tracks: [{ kind: 'sampled', target: 's.trim.end', keys: [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }] };
    const { at, idOf, trims } = play({ nodes: [square('s', 0, true)], clip, warnings: [] });
    at(250);
    expect(trims.resolve(idOf('s'))?.end).toBeCloseTo(0.25, 5);
  });
});

describe('svgClipBinder on ids holding dots', () => {
  it('fades an element whose id reads like a transform track\'s name', () => {
    const clip: Clip = { version: 1, tracks: [{ kind: 'sampled', target: 'logo.transform.highlight.opacity', keys: [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }] };
    const { scene, at, idOf } = play({ nodes: [square('logo.transform.highlight', 0)], clip, warnings: [] });
    at(500);
    const fill = (nodeAsShown(scene.overrides, scene.get(idOf('logo.transform.highlight'))!).data as { fill: { paint: { opacity?: number } } }).fill.paint;
    expect(fill.opacity).toBeCloseTo(0.5, 5);
  });

  it('moves an element whose id holds .transform. by its transform track', () => {
    const parsed = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect id="a.transform.b" width="10" height="10">'
      + '<animateTransform attributeName="transform" type="translate" from="0" to="10" dur="1s"/></rect></svg>');
    const { scene, at, idOf } = play(parsed);
    at(500);
    expect(scene.overrides.read(idOf('a.transform.b'))?.pose).toMatchObject({ x: 5 });
  });
});
