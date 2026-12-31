/**
 * Imported SMIL against Chromium's own playback of the same document: each fixture is paused at
 * several times with `setCurrentTime`, and what the browser shows there (an attribute's `animVal`,
 * a computed style, a shape's CTM) is compared with what the imported clip shows when the
 * animator's timeline is seeked to the same time.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator, createTarget, type ClipBinder, type Target } from '@weasel-js/animator';
import { createScene, worldPoseOf, type PoseComposition, type RectPose } from '@weasel-js/core';
import { boundsOfPath } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

const doc = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">${body}</svg>`;

/** The document in the page, its animations paused, and how to put it at a time. */
function browserPlayback(svg: string) {
  const host = document.createElement('div');
  host.innerHTML = svg;
  document.body.append(host);
  const root = host.querySelector('svg')!;
  root.pauseAnimations();
  return {
    at(ms: number) { root.setCurrentTime(ms / 1000); },
    el: (id: string) => root.getElementById(id) as SVGGraphicsElement,
    remove: () => host.remove(),
  };
}

/** A timeline of the imported clip on a hosted animator, put at a time by seeking and running a frame. */
function importedPlayback(clip: NonNullable<ReturnType<typeof parseSvg>['clip']>, binder: ClipBinder) {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(clip, binder), autoplay: false });
  return {
    at(ms: number) {
      timeline.seek(ms);
      hosted.tick(clock += 16);
    },
    dispose: () => hosted.dispose(),
  };
}

/** A binder whose every target holds a number or a color, starting at `bases`' value for its name. */
function recordingBinder(bases: Record<string, number | number[]>) {
  const targets = new Map<string, Target<unknown>>();
  const binder: ClipBinder = {
    target(name) {
      let t = targets.get(name);
      if (!t) {
        let committed: unknown = bases[name] ?? 0;
        t = createTarget<unknown>({ get: () => committed, set: (v) => { committed = v; } });
        targets.set(name, t);
      }
      return t;
    },
  };
  return { binder, read: (name: string) => (targets.get(name)?.read() ?? bases[name]) as number | number[] };
}

const rgbOf = (css: string): number[] => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map((n) => Number(n) / 255);
const cleanups: (() => void)[] = [];
afterEach(() => { for (const c of cleanups.splice(0)) c(); });

interface Probe {
  /** The track name the import moves it by. */
  name: string;
  /** Its value where nothing animates it, as the document writes it. */
  base: number | number[];
  /** What the browser shows. */
  browser(el: (id: string) => SVGGraphicsElement): number | number[];
}

const attr = (id: string, a: 'x' | 'y' | 'width' | 'height'): Probe['browser'] => (el) => (el(id) as SVGRectElement)[a].animVal.value;
const opacity = (id: string): Probe['browser'] => (el) => Number(getComputedStyle(el(id)).opacity);
const fill = (id: string): Probe['browser'] => (el) => rgbOf(getComputedStyle(el(id)).fill);

/** Compares every probe at every time, the import's value against the browser's. */
function compare(svg: string, probes: Probe[], times: number[]) {
  const parsed = parseSvg(svg);
  const { binder, read } = recordingBinder(Object.fromEntries(probes.map((p) => [p.name, p.base])));
  const imported = importedPlayback(parsed.clip!, binder);
  const browser = browserPlayback(svg);
  cleanups.push(imported.dispose, browser.remove);
  const rows: string[] = [];
  for (const ms of times) {
    imported.at(ms);
    browser.at(ms);
    for (const p of probes) {
      const want = p.browser(browser.el);
      const got = read(p.name);
      const gotRgb = Array.isArray(got) ? got.slice(0, 3) : got;
      const off = Array.isArray(want) ? Math.max(...want.map((w, i) => Math.abs(w - (gotRgb as number[])[i]))) : Math.abs(want - (got as number));
      if (!(off <= (Array.isArray(want) ? 1.5 / 255 : 1e-3))) rows.push(`${p.name} at ${ms} ms: browser ${JSON.stringify(want)}, import ${JSON.stringify(got)}`);
    }
  }
  expect(rows).toEqual([]);
  return parsed.warnings;
}

describe('imported SMIL against Chromium', () => {
  it('repeats an animation forever on its own period, past every other animation\'s end', () => {
    compare(doc(`
      <rect id="r" x="7" y="0" width="10" height="10">
        <animate attributeName="x" values="0;100" dur="2s" begin="1s" repeatCount="indefinite"/>
        <animate attributeName="y" values="0;10" dur="1s" fill="freeze"/>
      </rect>`), [
      { name: 'r.x', base: 7, browser: attr('r', 'x') },
      { name: 'r.y', base: 0, browser: attr('r', 'y') },
    ], [500, 1500, 2999, 4200, 9700, 60_500]);
  });

  it('adds an additive animation to the attribute, and never a to animation', () => {
    compare(doc(`
      <rect id="r" x="10" width="10" height="10" fill="#400000" opacity="0.25">
        <animate attributeName="x" values="0;50" dur="2s" additive="sum" fill="freeze"/>
        <animate attributeName="fill" from="#000000" to="#800000" dur="2s" additive="sum" fill="freeze"/>
        <animate attributeName="opacity" to="1" dur="2s" additive="sum" fill="freeze"/>
      </rect>`), [
      { name: 'r.x', base: 10, browser: attr('r', 'x') },
      { name: 'r.fill', base: [0x40 / 255, 0, 0, 1], browser: fill('r') },
      { name: 'r.opacity', base: 0.25, browser: opacity('r') },
    ], [500, 1000, 1500, 3000]);
  });

  it('accumulates each repeat onto the last, and a by animation by its by', () => {
    compare(doc(`
      <rect id="r" x="3" y="2" width="10" height="10">
        <animate attributeName="x" values="0;20" dur="1s" repeatCount="2.5" accumulate="sum" fill="freeze"/>
        <animate attributeName="y" by="5" dur="1s" repeatCount="3" accumulate="sum" fill="freeze"/>
      </rect>`), [
      { name: 'r.x', base: 3, browser: attr('r', 'x') },
      { name: 'r.y', base: 2, browser: attr('r', 'y') },
    ], [250, 1250, 2250, 2600, 3500]);
  });

  it('begins on another animation\'s end, and never on an event nobody sends', () => {
    const warnings = compare(doc(`
      <rect id="r" x="0" y="0" width="10" height="10">
        <animate id="a" attributeName="x" from="0" to="10" dur="1s" begin="0.5s" repeatCount="3" fill="freeze"/>
        <animate attributeName="width" from="10" to="20" dur="1s" begin="a.end" fill="freeze"/>
        <animate attributeName="height" from="10" to="20" dur="1s" begin="click"/>
      </rect>`), [
      { name: 'r.x', base: 0, browser: attr('r', 'x') },
      { name: 'r.width', base: 10, browser: attr('r', 'width') },
      { name: 'r.height', base: 10, browser: attr('r', 'height') },
    ], [300, 2700, 3000, 3900, 4250, 6000]);
    expect(warnings).toEqual(expect.arrayContaining([expect.stringContaining('<animate attributeName="height"> on #r begins on "click"')]));
  });

  // Chromium begins a repeat-timed animation on the repeat event, which a seek never sends, so this one plays live.
  it('begins on another animation\'s repeat as it plays', async () => {
    const svg = doc(`
      <rect id="r" x="0" y="0" width="10" height="10">
        <animate id="a" attributeName="x" from="0" to="10" dur="0.5s" begin="0.1s" repeatCount="3" fill="freeze"/>
        <animate id="b" attributeName="y" from="0" to="10" dur="1s" begin="a.repeat(2)+100ms" fill="freeze"/>
      </rect>`);
    const parsed = parseSvg(svg);
    const { binder, read } = recordingBinder({ 'r.y': 0 });
    const imported = importedPlayback(parsed.clip!, binder);
    // `animVal` holds the last frame Chromium serviced, which on a loaded machine trails `getCurrentTime()` after the
    // pause; a width counting milliseconds, sampled in that same frame, says which time it was.
    const browser = browserPlayback(svg.replace('</svg>',
      '<rect id="clock" width="0" height="1"><animate attributeName="width" from="0" to="100000" dur="100s"/></rect></svg>'));
    cleanups.push(imported.dispose, browser.remove);
    const root = browser.el('r').ownerSVGElement!;
    root.setCurrentTime(0);
    root.unpauseAnimations();
    await new Promise<void>((done) => {
      const poll = () => (root.getCurrentTime() >= 1.6 ? done() : void setTimeout(poll, 20));
      poll();
    });
    root.pauseAnimations();
    const ms = (browser.el('clock') as SVGRectElement).width.animVal.value;
    expect(ms).toBeGreaterThan(1300);
    // Chromium handles the repeat event at the frame after the repeat, so it begins up to two frames past 1200 ms: 34 ms
    // at full speed, more where a loaded machine draws in software. The next repeat is 500 ms on.
    const late = (root.getElementById('b') as SVGAnimationElement).getStartTime() * 1000 - 1200;
    expect(late).toBeGreaterThanOrEqual(-0.5);
    expect(late).toBeLessThan(150);
    imported.at(ms - late);
    expect(read('r.y') as number).toBeCloseTo((browser.el('r') as SVGRectElement).y.animVal.value, 2);
    expect(read('r.y') as number).toBeGreaterThan(2);
  });

  it('lays a later animation of an attribute over an earlier one, frozen or not, and lets go back to it', () => {
    compare(doc(`
      <rect id="r" x="7" y="3" width="10" height="10">
        <animate attributeName="x" values="0;100" dur="4s" fill="freeze"/>
        <animate attributeName="x" values="200;300" dur="1s" begin="1s"/>
        <animate attributeName="y" values="0;100" dur="1s" begin="2s" fill="freeze"/>
        <animate attributeName="y" values="50;60" dur="4s"/>
      </rect>`), [
      { name: 'r.x', base: 7, browser: attr('r', 'x') },
      { name: 'r.y', base: 3, browser: attr('r', 'y') },
    ], [500, 1500, 2500, 3500, 5000]);
  });

  it('lets go back to the frozen animations beneath it, not the attribute', () => {
    compare(doc(`
      <rect id="r" x="7" y="3" width="10" height="10">
        <animate attributeName="x" values="0;10" dur="1s" fill="freeze"/>
        <animate attributeName="x" values="20;30" dur="2s" begin="1s"/>
        <animate attributeName="y" values="0;10" dur="1s" fill="freeze"/>
        <animate attributeName="y" values="40;50" dur="1.5s" begin="0.5s" fill="freeze"/>
        <animate attributeName="y" values="100;200" dur="0.5s" begin="2.5s"/>
        <animate attributeName="width" values="0;10" dur="1s" fill="freeze"/>
        <animate attributeName="width" by="5" dur="1s" begin="0.5s" additive="sum" fill="freeze"/>
        <animate attributeName="width" values="20;30" dur="1s" begin="2s"/>
      </rect>`), [
      { name: 'r.x', base: 7, browser: attr('r', 'x') },
      { name: 'r.y', base: 3, browser: attr('r', 'y') },
      { name: 'r.width', base: 10, browser: attr('r', 'width') },
    ], [500, 2000, 2750, 3500, 5000]);
  });

  it('follows a paint animation it inherits until its own begins, and again once its own lets go', () => {
    compare(doc(`
      <g id="g" fill="#ff0000">
        <animate attributeName="fill" values="#ff0000;#0000ff" dur="2s" fill="freeze"/>
        <rect id="r" width="10" height="10"><animate attributeName="fill" values="#00ff00;#008000" begin="1s" dur="0.5s"/></rect>
      </g>`), [
      { name: 'g.fill', base: [1, 0, 0, 1], browser: fill('g') },
      { name: 'r.fill', base: [1, 0, 0, 1], browser: fill('r') },
    ], [250, 900, 1250, 1750, 2500]);
  });

  it('adds an additive animation onto another animation of the attribute', () => {
    compare(doc(`
      <rect id="r" x="7" width="10" height="10">
        <animate attributeName="x" values="0;100" dur="2s" fill="freeze"/>
        <animate attributeName="x" values="0;10" dur="1s" begin="0.5s" additive="sum" fill="freeze"/>
        <animate attributeName="width" from="10" to="20" dur="2s"/>
        <animate attributeName="width" by="5" dur="1s" begin="0.5s"/>
      </rect>`), [
      { name: 'r.x', base: 7, browser: attr('r', 'x') },
      { name: 'r.width', base: 10, browser: attr('r', 'width') },
    ], [250, 1000, 1700, 3000]);
  });

  it('runs a to animation from what the animation beneath it shows', () => {
    const warnings = compare(doc(`
      <rect id="r" x="7" y="3" width="10" height="10" fill="#ff0000" opacity="0.5">
        <animate attributeName="x" values="0;100" dur="4s" fill="freeze"/>
        <animate attributeName="x" to="200" dur="2s" begin="1s"/>
        <animate attributeName="y" values="0;40" dur="1s" repeatCount="indefinite"/>
        <animate attributeName="y" to="100" dur="2s" begin="0.5s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1"/>
        <animate attributeName="width" values="10;50" dur="4s" fill="freeze"/>
        <animate attributeName="width" to="90" dur="1s" begin="1s" repeatCount="1.5" fill="freeze"/>
        <animate attributeName="fill" from="#0000ff" to="#00ff00" dur="3s" fill="freeze"/>
        <animate attributeName="fill" to="#ffffff" dur="2s" begin="0.5s"/>
        <animate attributeName="opacity" to="1" dur="1s" begin="0s; 2s"/>
      </rect>`), [
      { name: 'r.x', base: 7, browser: attr('r', 'x') },
      { name: 'r.y', base: 3, browser: attr('r', 'y') },
      { name: 'r.width', base: 10, browser: attr('r', 'width') },
      { name: 'r.fill', base: [1, 0, 0, 1], browser: fill('r') },
      { name: 'r.opacity', base: 0.5, browser: opacity('r') },
    ], [250, 900, 1250, 1750, 2250, 2700, 3500, 5000]);
    expect(warnings).toEqual([]);
  });

  it('accumulates over a repeat that never ends', () => {
    compare(doc(`
      <rect id="r" x="7" y="2" width="10" height="10">
        <animate attributeName="x" values="0;20" dur="1s" repeatCount="indefinite" accumulate="sum"/>
        <animate attributeName="y" by="5" dur="1s" begin="0.5s" repeatCount="indefinite" accumulate="sum"/>
      </rect>`), [
      { name: 'r.x', base: 7, browser: attr('r', 'x') },
      { name: 'r.y', base: 2, browser: attr('r', 'y') },
    ], [250, 1250, 3700, 10_400]);
  });

  it('restarts at each later begin in its list', () => {
    compare(doc(`
      <rect id="r" x="7" y="3" width="10" height="10">
        <animate attributeName="x" values="0;100" dur="2s" begin="0s; 1s; 5s" fill="freeze"/>
        <animate attributeName="y" values="10;20" dur="1s" begin="0.5s; 2s"/>
      </rect>`), [
      { name: 'r.x', base: 7, browser: attr('r', 'x') },
      { name: 'r.y', base: 3, browser: attr('r', 'y') },
    ], [500, 1000, 1500, 1700, 2500, 4000, 5500, 8000]);
  });

  it('composes an additive animateTransform onto the element\'s own transform, and a replacing one alone', () => {
    compareCenters(`
      <rect id="a" x="0" y="0" width="10" height="10" transform="translate(30 40)">
        <animateTransform attributeName="transform" type="rotate" from="0 5 5" to="90 5 5" dur="1s" additive="sum" fill="freeze"/>
      </rect>
      <rect id="b" x="0" y="0" width="10" height="10" transform="translate(30 40)">
        <animateTransform attributeName="transform" type="translate" from="0 0" to="20 0" dur="1s" additive="sum" fill="freeze"/>
        <animateTransform attributeName="transform" type="scale" from="1" to="2" dur="1s" fill="freeze"/>
      </rect>`, ['a', 'b'], [250, 500, 1000, 2000]);
  });

  it('scales a group out of a singular transform of its own', () => {
    compareBoxes(`
      <g id="g" transform="translate(5 0) scale(0)">
        <animateTransform attributeName="transform" type="scale" from="0" to="1" dur="1s" fill="freeze"/>
        <rect id="a" x="10" y="10" width="10" height="10"/>
        <g transform="translate(20 0)"><rect id="b" width="4" height="4" transform="scale(2)"/></g>
      </g>`, ['a', 'b'], [0, 250, 500, 1000, 2000]);
  });

  it('lets an animateTransform go at its end, back to the element\'s own transform', () => {
    compareCenters(`
      <rect id="a" x="0" y="0" width="10" height="10" transform="translate(30 40)">
        <animateTransform attributeName="transform" type="rotate" from="0 5 5" to="90 5 5" dur="1s" additive="sum"/>
      </rect>
      <rect id="b" x="0" y="0" width="10" height="10" transform="translate(30 40)">
        <animateTransform attributeName="transform" type="scale" from="1" to="2" dur="1s" begin="0.5s" repeatCount="1.5"/>
      </rect>`, ['a', 'b'], [250, 750, 1500, 2500]);
  });

  it('moves an element along a path, outside its own transform, at one speed', () => {
    // Chromium measures the path by flattening its curves, and the import by their arc length: on this ~180-unit path
    // the two put a point up to two tenths of a unit apart (measured 2026-12-10), so a quarter is allowed.
    compareCenters(`
      <path id="p" d="M0 0 A30 20 0 0 1 60 0"/>
      <rect id="a" x="0" y="0" width="10" height="10" transform="rotate(30)">
        <animateMotion path="M0 0 L60 0 C60 30 90 30 90 0 Q120 -30 150 0" dur="2s" fill="freeze"/>
      </rect>
      <rect id="b" x="0" y="0" width="10" height="10" transform="translate(30 40)">
        <animateMotion values="0,0; 40,0; 40,40" calcMode="linear" keyTimes="0;0.25;1" dur="2s"/>
      </rect>
      <rect id="c" x="0" y="0" width="10" height="10">
        <animateMotion dur="1s" repeatCount="2" fill="freeze"><mpath href="#p"/></animateMotion>
      </rect>`, ['a', 'b', 'c'], [250, 700, 1300, 1999, 2600], 0.25);
  });

  // A turn swings each rect's center about the point it moves to, so the centers compare the angle too. Chromium
  // turns by `auto` and `auto-reverse` only: it leaves a fixed `rotate="30"` unturned (measured 2026-12-14), so that is not compared.
  it('turns an element to face along its path, backward, and at its keyPoints', () => {
    compareCenters(`
      <rect id="a" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 L60 0 C60 30 90 30 90 0 Q120 -30 150 0" rotate="auto" dur="2s" fill="freeze"/>
      </rect>
      <rect id="b" x="0" y="0" width="10" height="10" transform="translate(30 40)">
        <animateMotion path="M0 0 C30 0 30 40 60 40" rotate="auto-reverse" dur="2s"/>
      </rect>
      <rect id="c" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 C40 0 40 50 80 50 L80 90" keyPoints="0;0.4;1" keyTimes="0;0.6;1" calcMode="spline"
          keySplines="0.42 0 0.58 1; 0 0 0.58 1" rotate="auto" dur="2s" fill="freeze"/>
      </rect>`, ['a', 'b', 'c'], [250, 700, 1300, 1999, 2600], 0.25);
  });

  it('keeps an element facing the way its path runs where its keyPoints run back along it, hold, or jump', () => {
    compareCenters(`
      <rect id="a" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 C40 0 40 50 80 50 L80 90" keyPoints="1;0.2;0.2;0.7" keyTimes="0;0.4;0.6;1" calcMode="linear"
          rotate="auto" dur="2s" fill="freeze"/>
      </rect>
      <rect id="b" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 C40 0 40 50 80 50 L80 90" keyPoints="0.1;0.9;0.3" keyTimes="0;0.5;1" calcMode="linear"
          rotate="auto-reverse" dur="1s" repeatDur="2.4s" fill="freeze"/>
      </rect>
      <rect id="c" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 C40 0 40 50 80 50 L80 90" keyPoints="0.3;0.8;0.1" keyTimes="0;0.4;0.8" calcMode="discrete"
          rotate="auto" dur="2s" repeatDur="3.4s" fill="freeze"/>
      </rect>
      <rect id="d" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 L40 0 L40 50" rotate="auto" dur="1s" fill="freeze"/>
        <animateMotion path="M0 0 L30 30" rotate="auto" begin="2s" dur="1s" fill="freeze"/>
      </rect>`, ['a', 'b', 'c', 'd'], [250, 700, 900, 1300, 1750, 2300, 2600, 3500], 0.25);
  });

  it('moves an element to its keyPoints where its keyTimes place them, back along the path, eased, or in steps', () => {
    compareCenters(`
      <rect id="a" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 L60 0 C60 30 90 30 90 0" keyPoints="0;0.8;0.3;1" keyTimes="0;0.25;0.5;1" calcMode="linear" dur="2s" fill="freeze"/>
      </rect>
      <rect id="b" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 C40 0 40 50 80 50 L80 90" keyPoints="0;0.4;1" keyTimes="0;0.6;1" calcMode="spline"
          keySplines="0.42 0 0.58 1; 0 0 0.58 1" dur="2s" fill="freeze"/>
      </rect>
      <rect id="c" x="0" y="0" width="10" height="10">
        <animateMotion path="M0 0 L60 0 L60 60" keyPoints="0;0.5;0.9" keyTimes="0;0.4;0.8" calcMode="discrete" dur="2s" fill="freeze"/>
      </rect>`, ['a', 'b', 'c'], [250, 700, 1300, 1999, 2600], 0.25);
  });
});

/** Each of `ids`' centers, imported into a scene, against Chromium's at every time. */
function compareCenters(body: string, ids: string[], times: number[], tolerance = 1e-3) {
  const svg = doc(body);
  const parsed = parseSvg(svg);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const imported = importedPlayback(parsed.clip!, svgClipBinder(scene, parsed, drafts));
  const browser = browserPlayback(svg);
  cleanups.push(imported.dispose, browser.remove);
  const idOf = (source: string) => drafts.find((d) => d.source === source)!.id as NodeId;
  const rows: string[] = [];
  for (const ms of times) {
    imported.at(ms);
    browser.at(ms);
    for (const id of ids) {
      const pose = (scene.overrides.read(idOf(id))?.pose ?? scene.get(idOf(id))!.pose) as RectPose;
      const m = browser.el(id).getCTM()!;
      const want = [m.a * 5 + m.c * 5 + m.e, m.b * 5 + m.d * 5 + m.f];
      const got = [pose.x + pose.width / 2, pose.y + pose.height / 2];
      if (Math.hypot(want[0] - got[0], want[1] - got[1]) > tolerance) rows.push(`#${id} center at ${ms} ms: browser ${want.join(', ')}, import ${got.join(', ')}`);
    }
  }
  expect(rows).toEqual([]);
}

/** Each of `ids`' boxes in the document, imported into a scene, against Chromium's at every time: a shown path in its
 *  parent's frame, else its pose, against the browser's bounding box through its CTM. Shapes only scaled and moved. */
function compareBoxes(body: string, ids: string[], times: number[]) {
  const svg = doc(body);
  const parsed = parseSvg(svg);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const imported = importedPlayback(parsed.clip!, svgClipBinder(scene, parsed, drafts));
  const browser = browserPlayback(svg);
  cleanups.push(imported.dispose, browser.remove);
  const rows: string[] = [];
  for (const ms of times) {
    imported.at(ms);
    browser.at(ms);
    for (const id of ids) {
      const draft = drafts.find((d) => d.source === id)!;
      const shown = scene.overrides.read(draft.id as NodeId)?.path;
      const frame = draft.parentId === null ? { x: 0, y: 0 } : worldPoseOf(scene, draft.parentId as NodeId, 'document')!;
      const b = shown && boundsOfPath(shown);
      const got = b ? { ...b, x: b.x + frame.x, y: b.y + frame.y } : worldPoseOf(scene, draft.id as NodeId, 'document')!;
      const el = browser.el(id);
      const box = el.getBBox();
      const m = el.getCTM()!;
      const want = [m.a * box.x + m.e, m.d * box.y + m.f, m.a * box.width, m.d * box.height];
      const off = Math.max(...[got.x, got.y, got.width, got.height].map((v, i) => Math.abs(v - want[i])));
      if (off > 1e-3) rows.push(`#${id} box at ${ms} ms: browser ${want.join(', ')}, import ${[got.x, got.y, got.width, got.height].join(', ')}`);
    }
  }
  expect(rows).toEqual([]);
}
