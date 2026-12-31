import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import {
  buildSceneViewCommands, createScene, defaultDrawOne, type PoseComposition, type RectPose,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function play(body: string, root = '', keepHidden = false) {
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"${root}>${body}</svg>`, { keepHidden });
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
  const at = (ms: number) => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
  };
  /** How many boxes the painter draws where they can be seen. */
  const drawn = (): number => {
    const count = (cmds: readonly DrawCommand[], alpha: number): number => cmds.reduce((sum, c) => sum + (c.kind === 'group'
      ? count(c.children, alpha * (c.alpha ?? 1)) : alpha > 0 ? 1 : 0), 0);
    return count(buildSceneViewCommands(scene, VIEW, defaultDrawOne), 1);
  };
  const stored = () => scene.renderOrderNodes().map((node) => scene.isHidden(node.id as NodeId));
  return { at, drawn, stored, cancel: () => timeline.cancel({ commit: false }), nodes: scene.nodes.size };
}

const SHOW = '<set attributeName="display" to="inline" begin="1s" dur="1s"/>';
const HIDE = '<set attributeName="display" to="none" begin="1s" dur="1s"/>';
const RECT = '<rect width="9" height="9"/>';

describe('an element an animation of its display shows', () => {
  it.each([
    ['a shape', `<rect id="e" display="none" width="9" height="9">${SHOW}</rect>`, 1],
    ['a shape with a clip', `<clipPath id="c"><rect width="6" height="6"/></clipPath><rect id="e" display="none" width="9" height="9" clip-path="url(#c)">${SHOW}</rect>`, 1],
    ['a group', `<g id="e" display="none">${RECT}${RECT}${SHOW}</g>`, 2],
    ['a nested <svg>', `<svg id="e" display="none">${RECT}${RECT}${SHOW}</svg>`, 2],
    ['a <use>', `<defs><rect id="r" width="9" height="9"/></defs><use id="e" display="none" href="#r">${SHOW}</use>`, 1],
    ['the target of a <use>', `<defs><rect id="e" display="none" width="9" height="9">${SHOW}</rect></defs><use href="#e"/><use href="#e" x="1"/>`, 2],
    ['what a <use> target holds', `<defs><g id="g"><rect id="e" display="none" width="9" height="9">${SHOW}</rect></g></defs><use href="#g"/>`, 1],
    ['a <symbol>', `<symbol id="e" display="none">${RECT}${RECT}${SHOW}</symbol><use href="#e"/>`, 2],
    ['an element and its copy', `<rect id="e" display="none" width="9" height="9">${SHOW}</rect><use href="#e"/>`, 2],
  ])('is absent, drawn, and hidden again once cancelled: %s', (_, body, count) => {
    for (const keepHidden of [false, true]) {
      const { at, drawn, stored, cancel } = play(body, '', keepHidden);
      const before = stored();
      at(500);
      expect(drawn()).toBe(0);
      at(1500);
      expect(drawn()).toBe(count);
      expect(stored()).toEqual(before);
      cancel();
      expect(drawn()).toBe(0);
    }
  });

  it('is the root, by a CSS animation', () => {
    const { at, drawn } = play(`<style>@keyframes s{from{display:none}to{display:inline}}#e{animation:s 1s forwards}</style>${RECT}`, ' id="e" display="none"');
    at(0);
    expect(drawn()).toBe(0);
    at(1000);
    expect(drawn()).toBe(1);
  });

  it('shows with a <use> of it only while both show', () => {
    const { at, drawn } = play(`<defs><rect id="r" display="none" width="9" height="9">${SHOW}</rect></defs>
      <use id="u" display="none" href="#r"><set attributeName="display" to="inline" begin="1.5s" dur="1s"/></use>`);
    expect([500, 1200, 1700, 2200].map((ms) => { at(ms); return drawn(); })).toEqual([0, 0, 1, 0]);
  });

  it('stays hidden by its visibility', () => {
    const body = `<rect id="e" display="none" visibility="hidden" width="9" height="9">${SHOW}</rect>`;
    const { at, drawn } = play(body, '', true);
    at(1500);
    expect(drawn()).toBe(0);
  });
});

it('hides each copy of an element whose display an animation turns off', () => {
  const { at, drawn } = play(`<rect id="e" width="9" height="9">${HIDE}</rect><use href="#e"/>`);
  expect([500, 1500, 2500].map((ms) => { at(ms); return drawn(); })).toEqual([2, 0, 2]);
});

it('leaves out a hidden element nothing shows', () => {
  expect(play(`<g display="none">${RECT}</g><rect id="e" width="9" height="9">${HIDE}</rect>`).nodes).toBe(1);
});
