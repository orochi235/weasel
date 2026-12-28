/**
 * The CSS animation import against Chromium's own playback: each fixture's animations are paused at
 * several times through the Web Animations API, and what the browser computes there (the element's
 * CTM, its opacity) is compared with the imported track sampled at the same time.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator, createTarget, sampleTrack, type ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';
import { INTERPOLATIONS, type InterpolationName } from '../smil/interpolations';
import { cssTransformMatrix, cssTransformRest } from './cssTransformTrack';

const SVG = (css: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50" viewBox="0 0 100 50"><style>${css}</style>${body}</svg>`;

const host = document.createElement('div');
document.body.append(host);
afterEach(() => { host.innerHTML = ''; });

/** Pause `animations` at the time `at` gives each. */
function pauseAt(animations: readonly Animation[], at: (a: Animation) => number): void {
  for (const a of animations) {
    a.pause();
    a.currentTime = at(a);
  }
}

/** A time partway through `a`'s first pass, at a progress no fixture reads. */
function midPass(a: Animation): number {
  const { delay = 0, duration } = a.effect!.getTiming();
  return delay + 0.3719 * Number(duration);
}

/**
 * The browser's value of `read` at each of `times`, every animation in the fixture paused there. Chromium keeps the
 * value it last sampled while the progress is the same, so from a delay it fills to the instant the animation starts,
 * both progress 0, it goes on showing the delay's. Each time is reached from partway through a pass instead.
 */
function browserAt<T>(svg: string, times: number[], read: (el: SVGGraphicsElement) => T): T[] {
  host.innerHTML = svg;
  const el = host.querySelector<SVGGraphicsElement>('#r')!;
  void getComputedStyle(el).opacity;
  const animations = document.getAnimations().filter((a) => host.contains((a.effect as KeyframeEffect | null)?.target ?? null));
  expect(animations.length).toBeGreaterThan(0);
  return times.map((t) => {
    pauseAt(animations, midPass);
    void getComputedStyle(el).opacity;
    pauseAt(animations, () => t);
    return read(el);
  });
}

/** The imported track on `property` of `#r`, sampled at `t`. */
function importedAt(svg: string, property: string): { at: (t: number) => unknown; warnings: string[]; target: string } {
  const parsed = parseSvg(svg);
  const track = parsed.clip?.tracks.find((t) => (t as ClipSampledTrack).target?.startsWith(`r.${property}`)) as ClipSampledTrack | undefined;
  expect(track, `no track for ${property}`).toBeDefined();
  return { at: (t) => sampleTrack({ kind: 'sampled', keys: track!.keys, interpolate: track!.interpolate && INTERPOLATIONS[track!.interpolate as InterpolationName] } as never, t), warnings: parsed.warnings, target: track!.target! };
}

const near = (got: readonly number[], want: readonly number[], what: string) => {
  got.forEach((x, i) => expect(Math.abs(x - want[i]), `${what}[${i}]: imported ${x}, browser ${want[i]}`).toBeLessThan(0.01 * Math.max(1, Math.abs(want[i]))));
};

/** Compare `#r`'s transform through `times`, the browser's CTM against the imported matrix. */
function compareTransform(css: string, body: string, times: number[]): void {
  const svg = SVG(css, body);
  const browser = browserAt(svg, times, (el) => {
    const m = el.getCTM()!;
    return [m.a, m.b, m.c, m.d, m.e, m.f];
  });
  const imported = importedAt(svg, 'transform');
  expect(imported.warnings).toEqual([]);
  const type = imported.target.split('.transform.')[1];
  times.forEach((t, i) => near(cssTransformMatrix(type, imported.at(t) as number[]), browser[i], `t=${t}`));
}

function compareOpacity(css: string, body: string, times: number[]): void {
  const svg = SVG(css, body);
  const browser = browserAt(svg, times, (el) => Number(getComputedStyle(el).opacity));
  const imported = importedAt(svg, 'opacity');
  expect(imported.warnings).toEqual([]);
  times.forEach((t, i) => near([Math.min(1, Math.max(0, imported.at(t) as number))], [browser[i]], `t=${t}`));
}

/** Compare `#r`'s opacity through `times` with the whole clip played on an animator, so animations stacked on it fold
 *  and nested timelines loop; any other element's tracks move a target of their own. */
function compareStackedOpacity(css: string, body: string, times: number[]): void {
  const svg = SVG(css, body);
  const browser = browserAt(svg, times, (el) => Number(getComputedStyle(el).opacity));
  const parsed = parseSvg(svg);
  expect(parsed.warnings).toEqual([]);
  let committed = Number(new DOMParser().parseFromString(svg, 'image/svg+xml').getElementById('r')!.getAttribute('opacity') ?? 1);
  const target = createTarget<number>({ get: () => committed, set: (v) => { committed = v; } });
  const elsewhere = createTarget<number>({ get: () => 1, set: () => {} });
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const binder = { target: (name: string) => (name === 'r.opacity' ? target : elsewhere) };
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, binder), autoplay: false });
  try {
    times.forEach((t, i) => {
      timeline.seek(t);
      hosted.tick(clock += 16);
      near([Math.min(1, Math.max(0, target.read()))], [browser[i]], `t=${t}`);
    });
  } finally {
    hosted.dispose();
  }
}

/** `parsed`'s whole clip played on one target of number lists, committed at what `own` gives for its name: what it holds at each time. */
function listsAt(svg: string, own: (name: string) => number[], times: number[]): { name: string; values: number[][] } {
  const parsed = parseSvg(svg);
  expect(parsed.warnings).toEqual([]);
  let name = '';
  let committed: number[] = [];
  let target: ReturnType<typeof createTarget<number[]>> | undefined;
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const binder = {
    target: (n: string) => {
      if (target) return target;
      name = n;
      committed = own(n);
      return (target = createTarget<number[]>({ get: () => committed, set: (v) => { committed = v; } }));
    },
    interpolate: INTERPOLATIONS,
  };
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, binder), autoplay: false });
  const values = times.map((t) => {
    timeline.seek(t);
    hosted.tick(clock += 16);
    return target!.read();
  });
  hosted.dispose();
  return { name, values };
}

const RECT = '<rect id="r" x="10" y="10" width="20" height="10" stroke="#000" stroke-width="4"/>';
const TIMES = [0, 90, 250, 400, 500, 610, 750, 930, 999, 1000, 1200];

describe('CSS animation import against Chromium', () => {
  it('moves a transform of several matching functions, eased', () => {
    compareTransform('@keyframes k { 0% { transform: translate(0, 0) rotate(0deg) scale(1) } '
      + '40% { transform: translate(20px, 5px) rotate(120deg) scale(1.5, 0.5) } 100% { transform: translate(5px, 30px) rotate(-200deg) scale(2) } } '
      + '#r { animation: k 1s ease-in-out both }', RECT, TIMES);
  });

  it('goes through a decomposed matrix between keyframes whose functions differ', () => {
    compareTransform('@keyframes k { 0% { transform: rotate(0deg) translate(10px, 0) } 30% { transform: rotate(170deg) } '
      + '70% { transform: scale(-1, 1) translate(5px, 2px) } 100% { transform: skewX(20deg) scale(2, 0.5) rotate(30deg) } } '
      + '#r { animation: k 1s linear both }', RECT, TIMES);
  });

  it('runs a mixed list backward on alternate passes', () => {
    compareTransform('@keyframes k { 0% { transform: rotate(0deg) } 50% { transform: rotate(90deg) } 100% { transform: scale(2) translate(4px, 0) } } '
      + '#r { animation: k 500ms cubic-bezier(0.3, 0.1, 0.7, 1.4) 2 alternate both }', RECT, TIMES);
  });

  it('turns and scales about a percentage origin in the fill-box', () => {
    compareTransform('@keyframes k { to { transform: rotate(90deg) scale(1.5) } } '
      + '#r { animation: k 1s linear both; transform-box: fill-box; transform-origin: 50% 25% }', RECT, TIMES);
  });

  it('places a keyword origin in the stroke-box', () => {
    compareTransform('@keyframes k { to { transform: skewX(30deg) rotate(45deg) } } '
      + '#r { animation: k 1s linear both; transform-box: stroke-box; transform-origin: right bottom }', RECT, TIMES);
  });

  it('turns a transform attribute about the corner of the box its transform-box names', () => {
    for (const box of ['fill-box', 'view-box']) {
      compareTransform(`@keyframes k { to { transform: none } } #r { animation: k 1s linear both; transform-box: ${box} }`,
        '<rect id="r" x="10" y="10" width="20" height="10" transform="scale(2)"/>', TIMES);
    }
  });

  it('places an origin in the viewport\'s box by default', () => {
    compareTransform('@keyframes k { to { transform: rotate(-60deg) translateX(10%) } } '
      + '#r { animation: k 1s linear both; transform-origin: 25% 10px }', RECT, TIMES);
  });

  it('starts and ends at the element\'s own transform where the keyframes give none, without a fill', () => {
    compareTransform('@keyframes k { 50% { transform: translate(10px, 0) rotate(90deg) } } #r { animation: k 1s linear 100ms }',
      '<rect id="r" x="10" y="10" width="20" height="10" transform="translate(4 3)"/>', TIMES);
  });

  it('adds a transform onto the element\'s own', () => {
    compareTransform('@keyframes k { from { transform: rotate(0) } to { transform: rotate(90deg) scale(2) } } '
      + '#r { animation: k 1s linear both; animation-composition: add }', '<rect id="r" x="10" y="10" width="20" height="10" style="transform: translate(5px, 2px) rotate(10deg)"/>', TIMES);
  });

  it('accumulates a transform onto the element\'s own', () => {
    compareTransform('@keyframes k { from { transform: rotate(0) scale(1) } to { transform: rotate(90deg) scale(2) } } '
      + '#r { animation: k 1s linear both; animation-composition: accumulate }', '<rect id="r" x="10" y="10" width="20" height="10" style="transform: rotate(30deg) scale(1.5)"/>', TIMES);
  });

  it('adds an opacity onto the element\'s own', () => {
    compareOpacity('@keyframes f { from { opacity: 0 } to { opacity: 0.5 } } #r { animation: f 1s linear both; animation-composition: add }',
      '<rect id="r" width="10" height="10" opacity="0.25"/>', TIMES);
  });

  it('adds an animation onto another of the same property where its composition says to', () => {
    compareStackedOpacity('@keyframes a { from { opacity: 0.2 } to { opacity: 0.6 } } @keyframes b { from { opacity: 0 } to { opacity: 0.3 } } '
      + '#r { animation: a 1s linear both, b 500ms linear 200ms forwards; animation-composition: replace, add }',
    '<rect id="r" width="10" height="10" opacity="0.5"/>', [0, 100, 300, 500, 700, 900, 1200]);
    compareStackedOpacity('@keyframes a { from { opacity: 0.1 } to { opacity: 0.5 } } @keyframes b { 50% { opacity: 0.4 } } '
      + '#r { animation: a 2s linear both, b 1s linear; animation-composition: replace, accumulate }',
    '<rect id="r" width="10" height="10"/>', [0, 250, 500, 750, 1500, 2500]);
  });

  it('shows an animation through the delay of one replacing it, and again after its end', () => {
    const two = '@keyframes a { from { opacity: 0.1 } to { opacity: 0.9 } } @keyframes b { from { opacity: 0.8 } to { opacity: 0.2 } } ';
    const body = '<rect id="r" width="10" height="10" opacity="0.5"/>';
    const times = [0, 250, 600, 999, 1000, 1300, 1500, 1999, 2000, 2600];
    for (const list of [
      'a 1s linear, b 1s linear 1s forwards', 'a 2s linear forwards, b 500ms ease-in 500ms', 'a 1s linear 500ms, b 1s linear',
      'a 400ms linear infinite, b 1s linear 1s', 'a 100ms linear 20, b 500ms linear 750ms both', 'a 1s linear, b 0s 500ms forwards',
    ]) compareStackedOpacity(`${two}#r { animation: ${list} }`, body, times);
  });

  it('runs from or to what the animation beneath shows where the keyframes give no value there', () => {
    const frames = '@keyframes a { from { opacity: 0.1 } to { opacity: 0.9 } } @keyframes to { to { opacity: 0.2 } } @keyframes from { from { opacity: 1 } } '
      + '@keyframes mid { 30% { opacity: 1 } 60% { opacity: 0.3 } } ';
    const times = [0, 130, 260, 500, 777, 999, 1000, 1400, 1700, 2100, 2600];
    for (const list of [
      'a 2s linear, to 1s linear', 'a 2s linear, to 1s ease-in-out 500ms both', 'a 2s linear forwards, from 1s ease-out 250ms', 'a 2s linear, mid 1s linear 400ms',
      'a 700ms linear infinite alternate, to 1s steps(4, jump-start) 100ms', 'a 2s linear, to 300ms linear 5.5 alternate', 'a 2s linear both, to 1s linear reverse both',
      'a 2s linear, to 1s linear 0.6 forwards', 'a 900ms linear, to 2s linear', 'a 2s linear, mid 500ms ease-in infinite, to 1s linear 200ms',
    ]) compareStackedOpacity(`${frames}#r { animation: ${list} }`, '<rect id="r" width="10" height="10" opacity="0.5"/>', times);
  });

  it('runs a transform and a color from what the animation beneath shows', () => {
    const turns = SVG('@keyframes a { from { transform: translate(0, 0) rotate(0deg) } to { transform: translate(20px, 5px) rotate(200deg) } } '
      + '@keyframes b { to { transform: translate(5px, 30px) rotate(-90deg) } } #r { animation: a 2s linear, b 1s ease-in 500ms }', RECT);
    const times = [100, 300, 700, 1100, 1400, 1700];
    const matrices = browserAt(turns, times, (el) => {
      const m = el.getCTM()!;
      return [m.a, m.b, m.c, m.d, m.e, m.f];
    });
    const moved = listsAt(turns, (name) => cssTransformRest(name.split('.transform.')[1], [1, 0, 0, 1, 0, 0]), times);
    times.forEach((t, i) => near(cssTransformMatrix(moved.name.split('.transform.')[1], moved.values[i]), matrices[i], `transform at ${t}`));
    const fills = SVG('@keyframes a { from { fill: #ff0000 } to { fill: #0000ff } } @keyframes b { to { fill: #00ff00 } } #r { animation: a 2s linear, b 1s linear 200ms }', RECT);
    const colors = browserAt(fills, times, (el) => (getComputedStyle(el).fill.match(/[\d.]+/g) ?? []).slice(0, 3).map((n) => Number(n) / 255));
    const shown = listsAt(fills, () => [0, 0, 0, 1], times);
    times.forEach((t, i) => near(shown.values[i].slice(0, 3), colors[i], `fill at ${t}`));
  });

  it('fills with an animation of no duration', () => {
    const fade = '@keyframes f { from { opacity: 0.1 } to { opacity: 0.9 } } ';
    const body = '<rect id="r" width="10" height="10" opacity="0.5"/>';
    // Not an endless alternating run: Chromium takes `fmod(Infinity, 2)` as an even pass, where Web Animations ends one
    // forward in either direction (cssStack.test.ts holds that).
    for (const list of ['f 0s forwards', 'f 0s 500ms both', 'f 0s 500ms backwards', 'f 0s 500ms infinite forwards', 'f 0s linear 500ms 1.25 alternate forwards']) {
      compareStackedOpacity(`${fade}#r { animation: ${list} }`, body, [0, 250, 499, 501, 900]);
    }
  });

  it('loops an animation running forever on a period another does not share, from its delay', () => {
    const fade = '@keyframes f { from { opacity: 0.1 } to { opacity: 0.9 } } ';
    const body = '<rect id="r" width="10" height="10" opacity="0.5"/><rect id="s" width="10" height="10"/>';
    const times = [0, 200, 400, 1250, 2600, 9350];
    compareStackedOpacity(`${fade}#r { animation: f 1s linear 300ms infinite } #s { animation: f 700ms linear infinite }`, body, times);
    compareStackedOpacity(`${fade}#r { animation: f 1s ease-in 300ms infinite alternate backwards } #s { animation: f 700ms linear infinite }`, body, times);
  });

  it('repeats an animation many times over, alternating and cut partway through its last pass', () => {
    compareStackedOpacity('@keyframes f { from { opacity: 0.1 } to { opacity: 0.9 } } #r { animation: f 100ms ease-in 150ms 25.5 alternate both }',
      '<rect id="r" width="10" height="10" opacity="0.5"/>', [0, 100, 180, 1290, 2500, 2680, 2700, 2750, 3000]);
    compareStackedOpacity('@keyframes f { from { opacity: 0.1 } to { opacity: 0.9 } } #r { animation: f 100ms linear -250ms 30 }',
      '<rect id="r" width="10" height="10" opacity="0.5"/>', [0, 20, 1500, 2700, 2749, 2800]);
  });

  it('turns a dash over halfway between none and a pattern, and interpolates between two patterns', () => {
    const numbers = (dash: string): number[] => (dash.match(/[\d.]+/g) ?? []).map(Number);
    const drawn = (dash: number[]): number[] => (dash.some((d) => d !== 0) ? dash : []);
    const compare = (css: string, times: number[]): void => {
      const svg = SVG(css, '<path id="r" d="M0 10H90" stroke="black"/>');
      const browser = browserAt(svg, times, (el) => drawn(numbers(getComputedStyle(el).strokeDasharray)));
      const imported = importedAt(svg, 'stroke-dasharray');
      times.forEach((t, i) => {
        const got = drawn(imported.at(t) as number[]);
        expect(got.length, `t=${t}`).toBe(browser[i].length);
        near(got, browser[i], `t=${t}`);
      });
    };
    compare('@keyframes d { from { stroke-dasharray: none } to { stroke-dasharray: 8 4 } } #r { animation: d 1s linear both }', [250, 750]);
    compare('@keyframes d { from { stroke-dasharray: 8 4 } } #r { animation: d 1s ease-in both }', [250, 600, 750]);
    compare('@keyframes d { from { stroke-dasharray: none } 50% { stroke-dasharray: 8 4 } to { stroke-dasharray: 16 8 } } #r { animation: d 1s linear both }', [125, 375, 750]);
  });

  it('mixes a color changing its alpha premultiplied', () => {
    for (const [from, animation] of [['transparent', '1s linear'], ['rgb(0 0 255 / .2)', '1s cubic-bezier(.3, -1, .7, 2)'], ['rgb(0 255 0 / .5)', '1s linear 0.6']]) {
      const svg = SVG(`@keyframes f { from { fill: ${from} } to { fill: red } } #r { animation: f ${animation} both }`, RECT);
      const premultiplied = ([r, g, b, a = 1]: readonly number[]): number[] => [r * a, g * a, b * a, a];
      const browser = browserAt(svg, TIMES, (el) => premultiplied((getComputedStyle(el).fill.match(/[\d.]+/g) ?? []).map((n, i) => (i < 3 ? Number(n) / 255 : Number(n)))));
      const imported = importedAt(svg, 'fill');
      TIMES.forEach((t, i) => near(premultiplied((imported.at(t) as number[]).map((v) => Math.min(1, Math.max(0, v)))), browser[i], `${from} at ${t}`));
    }
  });

  it('shows an element between none and a display that shows, either way, reversed, stepped, and cut', () => {
    const frames = '@keyframes out { from { display: inline } to { display: none } } @keyframes in { from { display: none } to { display: inline } } ';
    for (const animation of [
      'out 1s linear both', 'in 1s linear both', 'out 1s linear reverse both', 'in 1s linear 2 alternate both', 'out 1s step-end both', 'out 1s linear 0.6 both',
    ]) {
      const svg = SVG(`${frames}#r { animation: ${animation} }`, RECT);
      const times = [250, 400, 599, 700, 990, 1010, 1200, 2100];
      const browser = browserAt(svg, times, (el) => getComputedStyle(el).display !== 'none');
      const imported = importedAt(svg, 'display');
      expect(times.map((t) => (imported.at(t) as number) >= 0.5), animation).toEqual(browser);
    }
  });

  it('follows a CSS-wide keyword in an origin, a transform, and a keyframe', () => {
    const turn = '@keyframes k { to { transform: rotate(90deg) translateX(50%) } } #r { animation: k 1s linear both; transform-box: fill-box; ';
    for (const word of ['initial', 'unset', 'revert', 'inherit']) {
      compareTransform(`${turn}transform-origin: ${word} } #g { transform-origin: 25% 75% }`, `<g id="g">${RECT}</g>`, TIMES);
    }
    for (const word of ['initial', 'revert-layer', 'unset', 'inherit']) {
      compareOpacity(`@keyframes f { from { opacity: 0 } to { opacity: ${word} } } #r { animation: f 1s linear both; opacity: 0.4 } #g { opacity: 0.7 }`,
        `<g id="g">${RECT}</g>`, TIMES);
    }
  });

  it('lets the later of the shorthand and a longhand win', () => {
    const fade = '@keyframes f { from { opacity: 0 } to { opacity: 1 } } ';
    compareOpacity(`${fade}#r { animation-duration: 4s; animation: f 1s linear both }`, '<rect id="r" width="10" height="10"/>', TIMES);
    compareOpacity(`${fade}#r { animation: f 1s linear both; animation-duration: 4s }`, '<rect id="r" width="10" height="10"/>', [0, 500, 1000, 2500, 4000]);
  });

  it('shows what an easing that jumps shows at the exact times of the keyframes', () => {
    const frames = '@keyframes f { from { opacity: 0.1 } 50% { opacity: 0.4 } to { opacity: 0.9 } } ';
    const body = '<rect id="r" width="10" height="10" opacity="0.5"/>';
    const times = [0, 1, 249, 250, 251, 499, 500, 501, 749, 750, 751, 999, 1000, 1001, 1499, 1500, 1501, 2000, 2500];
    for (const easing of ['step-start', 'step-end', 'steps(2, jump-both)', 'linear(0.5, 1)', 'linear(0, 1, 0.25)', 'linear(0, 0 50%, 1 50%, 1)', 'linear(0, 0.2 50%, 0.8 50%, 0.5)']) {
      for (const rest of ['both', '500ms both', '500ms', 'reverse both', '0.75 reverse both', '2 alternate both', '500ms infinite both']) compareStackedOpacity(`${frames}#r { animation: f 1s ${easing} ${rest} }`, body, times);
    }
  });

  it('plays the segments around a pair of keyframes with nothing between them', () => {
    const frames = '@keyframes k { 0% { transform: scale(1) } 40% { transform: scale(0) } 60% { transform: rotate(90deg) } 100% { transform: rotate(0deg) } } ';
    for (const rest of ['both', 'reverse both']) compareTransform(`${frames}#r { animation: k 1s linear ${rest} }`, RECT, [0, 200, 390, 480, 520, 610, 800, 1000]);
  });

  it('accumulates a matrix onto the element\'s own', () => {
    compareTransform('@keyframes k { from { transform: matrix(1, 0, 0, 1, 0, 0) } to { transform: matrix(3, 0, 0, 3, 4, 0) } } '
      + '#r { animation: k 1s linear both; animation-composition: accumulate }', '<rect id="r" x="10" y="10" width="20" height="10" style="transform: matrix(2, 0, 0, 2, 1, 0)"/>', TIMES);
  });

  it('turns the short way between two decomposed matrices, carried along the keyframes, and the way written between two rotates', () => {
    const turn = (deg: number) => {
      const [cos, sin] = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)];
      return `matrix(${cos}, ${sin}, ${-sin}, ${cos}, 0, 0)`;
    };
    const frames = (...lists: string[]) => `@keyframes k { ${lists.map((l, i) => `${(100 * i) / (lists.length - 1)}% { transform: ${l} }`).join(' ')} } #r { animation: k 1s linear both }`;
    for (const lists of [
      [turn(170), turn(-170)], [turn(-170), turn(170)], [turn(170), turn(-170), turn(-50), turn(70), turn(170)], ['rotate(170deg) scale(2)', 'scale(1.5) rotate(-170deg)'],
      ['rotate(170deg) scale(2)', 'scale(-1, 1) rotate(20deg)'], ['rotate(170deg)', 'rotate(-170deg)'],
    ]) compareTransform(frames(...lists), RECT, [0, 100, 250, 400, 600, 900, 1000]);
  });
});
