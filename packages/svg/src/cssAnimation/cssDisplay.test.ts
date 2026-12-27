import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator, createTarget, type ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';

const parse = (css: string, body = '<rect id="r" width="9" height="9"/>') => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>`
  + `@keyframes out { from { display: inline } to { display: none } } @keyframes in { from { display: none } to { display: inline } } `
  + `@keyframes blink { 50% { display: none } } @keyframes fade { to { opacity: 0 } } ${css}</style>${body}</svg>`);

/** Whether `#r` shows at each of `times` under `animation`. */
function shows(animation: string, times: number[]): boolean[] {
  const { clip, warnings } = parse(`#r { animation: ${animation} }`);
  expect(warnings).toEqual([]);
  let committed = 1;
  const target = createTarget<number>({ get: () => committed, set: (v) => { committed = v; } });
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(clip!, { target: () => target }), autoplay: false });
  try {
    return times.map((t) => {
      timeline.seek(t);
      hosted.tick(clock += 16);
      return target.read() >= 0.5;
    });
  } finally {
    hosted.dispose();
  }
}

describe('a CSS animation of display', () => {
  it('shows an element wherever it is between none and shown', () => {
    expect(shows('out 1s linear both', [0, 400, 600, 999, 1000])).toEqual([true, true, true, true, false]);
    expect(shows('in 1s linear both', [0, 1, 400, 999, 1000])).toEqual([false, true, true, true, true]);
    expect(shows('out 1s ease-in-out both', [100, 990, 1000])).toEqual([true, true, false]);
  });

  it('does so on a backward pass, through a stepped easing, and where a pass is cut', () => {
    expect(shows('out 1s linear 2 alternate both', [999, 1001, 1500, 2000])).toEqual([true, true, true, true]);
    expect(shows('in 1s linear reverse both', [0, 600, 999, 1000])).toEqual([true, true, true, false]);
    expect(shows('in 1s step-end both', [0, 600, 999, 1000])).toEqual([false, false, false, true]);
    expect(shows('out 1s step-start both', [1, 600])).toEqual([false, false]);
    expect(shows('out 1s linear 1.75 forwards', [900, 1001, 1750, 2500])).toEqual([true, true, true, true]);
    expect(shows('in 1s linear reverse 1.25 forwards', [999, 1100, 1250, 2500])).toEqual([true, true, true, true]);
    expect(shows('blink 1s linear 0.5 forwards', [499, 500, 900])).toEqual([true, false, false]);
    expect(shows('in 1s linear -500ms paused', [0, 900])).toEqual([true, true]);
    expect(shows('in 1s linear paused', [0, 900])).toEqual([false, false]);
  });
});

describe('a CSS animation the drawing cannot reach', () => {
  const targets = (css: string, body: string) => {
    const { clip } = parse(`.f { animation: fade 1s infinite } #r { animation: fade 1s } ${css}`, `${body}<rect id="r" width="9" height="9"/>`);
    return { targets: clip?.tracks.map((t) => (t as ClipSampledTrack).target ?? t.label), endless: clip?.duration === null };
  };
  const hidden = '<rect id="h" class="f" width="9" height="9"/>';

  it('does not run, nor make the clip endless', () => {
    for (const body of [`<g display="none"><g>${hidden}</g></g>`, `<g style="display: none">${hidden}</g>`, hidden.replace('class', 'display="none" class')]) {
      expect(targets('', body)).toEqual({ targets: ['r.opacity'], endless: false });
    }
    expect(targets('#g { display: none !important; animation: in 1s }', `<g id="g">${hidden}</g>`)).toEqual({ targets: ['r.opacity'], endless: false });
  });

  it('runs where the clip shows the element, a <use> draws it, or only <defs> holds it', () => {
    const both = { targets: ['#h fade', 'r.opacity'], endless: true };
    expect(targets('#g { animation: in 1s }', `<g id="g" display="none">${hidden}</g>`)).toEqual({ targets: ['g.display', ...both.targets], endless: true });
    expect(targets('', `<g id="g" display="none"><set attributeName="display" to="inline" dur="1s"/>${hidden}</g>`)).toEqual({ targets: ['g.display', ...both.targets], endless: true });
    expect(targets('', `<g display="none">${hidden}</g><use href="#h"/>`)).toEqual(both);
    expect(targets('', `<defs>${hidden}</defs><use href="#h"/>`)).toEqual(both);
  });

  it('does not run where only a <use> that draws nothing names it, or its <switch> passes over it', () => {
    const only = { targets: ['r.opacity'], endless: false };
    const inside = `<g display="none">${hidden}</g>`;
    for (const body of [
      `${inside}<use href="#h" display="none"/>`, `${inside}<g display="none"><use href="#h"/></g>`, `${inside}<use href="#h" requiredExtensions="x"/>`,
      `${inside}<g display="none"><use id="u" href="#h"/></g><use href="#u" display="none"/>`,
      `${inside}<defs><use href="#h"/></defs>`, `${inside}<symbol id="s"><use href="#h"/></symbol>`,
      `<switch><rect width="9" height="9"/>${hidden}</switch>`, `<switch><rect width="9" height="9"/><g>${hidden}</g></switch>`, `<g requiredExtensions="x">${hidden}</g>`,
    ]) expect([body, targets('', body)]).toEqual([body, only]);
  });

  it('runs under a root whose conditions fail, which is drawn all the same', () => {
    const { clip, nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" requiredExtensions="x"><style>@keyframes fade { to { opacity: 0 } } #r { animation: fade 1s }</style><rect id="r" width="9" height="9"/></svg>');
    expect([nodes.length, clip?.tracks.length]).toEqual([1, 1]);
  });

  it('runs where a <use> that draws names it, through others or not', () => {
    const both = { targets: ['#h fade', 'r.opacity'], endless: true };
    const inside = `<g display="none">${hidden}</g>`;
    for (const body of [
      `<g display="none"><use id="u" href="#h"/>${hidden}</g><use href="#u"/>`, `${inside}<symbol id="s"><use href="#h"/></symbol><use href="#s"/>`,
      `<switch><rect width="9" height="9"/>${hidden}</switch><use href="#h"/>`, `<switch>${hidden}<rect width="9" height="9"/></switch>`,
      `<defs><use id="u" href="#h"/></defs>${inside}<g display="none"><use id="v" href="#u"/></g><use href="#v"/>`,
      `${inside}<defs><clipPath id="c"><use href="#h"/></clipPath></defs><rect width="9" height="9" clip-path="url(#c)"/>`,
    ]) expect([body, targets('', body)]).toEqual([body, both]);
  });
});
