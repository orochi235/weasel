import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, type PoseComposition, type RectPose } from '@weasel-js/core';
import { boundsOfPath, type Path } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

/** `body` parsed, drafted into a scene scaled by `scale` and bound, with element `source`'s node and a seek that ticks
 *  the animator. */
function play(body: string, source: string, scale = 1) {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  for (const d of drafts) {
    const pose = scene.get(d.id as NodeId)!.pose;
    scene.setPose(d.id as NodeId, { ...pose, x: pose.x * scale, y: pose.y * scale, width: pose.width * scale, height: pose.height * scale });
  }
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
  const id = drafts.find((d) => d.source === source)!.id as NodeId;
  const at = (ms: number) => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
  };
  const shown = () => scene.overrides.read(id);
  const stored = () => (scene.get(id)!.data as { path: Path }).path;
  return { at, shown, stored };
}

/** An animation running on past the others, so a seek past them commits what they leave. */
const LATER = '<rect id="later" width="1" height="1"><animate attributeName="x" from="0" to="1" dur="3s"/></rect>';

describe('svgClipBinder on geometry SVG draws nothing for', () => {
  it('shows and commits an empty d as nothing', () => {
    const { at, shown, stored } = play(`<path id="p" d="M0 0L10 10" stroke="black"><set attributeName="d" to="" dur="1s" fill="freeze"/></path>${LATER}`, 'p');
    at(500);
    expect(shown()?.alpha).toBe(0);
    at(1500);
    const path = stored();
    expect(path.kind === 'polygon' && path.commands.length).toBe(0);
  });

  it('shows a radius animated to zero or less as nothing, as static import drops it', () => {
    const { at, shown } = play('<circle id="c" r="10" fill="red"><animate attributeName="r" from="10" to="-10" dur="1s"/></circle>', 'c');
    at(250);
    expect(shown()?.alpha ?? 1).toBe(1);
    at(900);
    expect(shown()?.alpha).toBe(0);
  });

  it('shows a stroked rectangle animated to zero width as nothing, not a line', () => {
    const { at, shown } = play('<rect id="r" width="10" height="10" stroke="black"><animate attributeName="width" from="10" to="0" dur="1s" fill="freeze"/></rect>', 'r');
    at(1000);
    expect(shown()?.alpha).toBe(0);
  });
});

describe('svgClipBinder on compact point lists', () => {
  it('reads a polygon\'s points as its static import does, a sign starting the next number', () => {
    const { at, shown } = play('<polygon id="p" points="0,0 10-5 20,0"><animate attributeName="points" to="0,0 10-15 20,0" dur="1s"/></polygon>', 'p');
    at(500);
    const path = shown()?.path;
    expect(path?.kind === 'polygon' && Array.from(path.coords)).toEqual([0, 0, 10, -10, 20, 0]);
  });
});

describe('svgClipBinder on malformed points', () => {
  it('starts from the points drawn before the error, as the static import does', () => {
    const { at, shown } = play('<polygon id="p" points="0,0 10,0 10,10 0,,10"><animate attributeName="points" to="0,0 20,0 20,20" dur="1s"/></polygon>', 'p');
    at(500);
    const path = shown()?.path;
    expect(path?.kind === 'polygon' && Array.from(path.coords)).toEqual([0, 0, 15, 0, 15, 15]);
  });
});

describe('svgClipBinder on points of another count', () => {
  it('shows a polygon set to more points than it has, every point of them', () => {
    const { at, shown } = play(`<polygon id="p" points="0,0 10,0 10,10"><set attributeName="points" to="0,0 10,0 10,10 0,10" dur="1s"/></polygon>${LATER}`, 'p');
    at(500);
    const path = shown()?.path;
    expect(path?.kind === 'polygon' && Array.from(path.coords)).toEqual([0, 0, 10, 0, 10, 10, 0, 10]);
  });

  it('steps a discrete points animation to a value of another count', () => {
    const { at, shown } = play(`<polygon id="p" points="0,0 10,0 10,10"><animate attributeName="points" values="0,0 10,0 10,10;0,0 20,0 20,20 0,20" calcMode="discrete" dur="1s"/></polygon>${LATER}`, 'p');
    at(250);
    const before = shown()?.path;
    expect(before?.kind === 'polygon' && Array.from(before.coords)).toEqual([0, 0, 10, 0, 10, 10]);
    at(750);
    const after = shown()?.path;
    expect(after?.kind === 'polygon' && Array.from(after.coords)).toEqual([0, 0, 20, 0, 20, 20, 0, 20]);
  });
});

describe('svgClipBinder on a path\'s fill rule', () => {
  it('keeps an evenodd path\'s rule as it moves its d', () => {
    const { at, shown } = play('<path id="p" fill-rule="evenodd" d="M0 0H10V10H0Z M2 2H8V8H2Z">'
      + '<animate attributeName="d" to="M0 0H10V10H0Z M3 3H7V7H3Z" dur="1s"/></path>', 'p');
    at(500);
    const path = shown()?.path;
    expect(path?.kind === 'polygon' && path.fillRule).toBe('evenodd');
  });
});

describe('svgClipBinder on a shape of no size', () => {
  it('scales it as the import scaled the rest', () => {
    const { at, shown } = play(`<rect width="10" height="10"/><circle id="c" cx="5" cy="5" r="0" fill="red"><animate attributeName="r" from="0" to="10" dur="1s" fill="freeze"/></circle>${LATER}`, 'c', 2);
    at(500);
    const path = shown()?.path;
    expect(path && boundsOfPath(path).width).toBeCloseTo(20);
  });
});
