import { describe, expect, it } from 'vitest';
import { bindClip, createHostedAnimator, createTarget, type ClipBinder, type Target } from '@weasel-js/animator';
import { parseSvg } from '../index';

/** `name`'s value as the imported clip shows it at each of `times`, seeked in order. */
function played(body: string, name: string, base: number, times: number[]): number[] {
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  let committed: unknown = base;
  const target: Target<unknown> = createTarget<unknown>({ get: () => committed, set: (v) => { committed = v; } });
  const binder: ClipBinder = { target: (n) => (n === name ? target : createTarget<unknown>({ get: () => 0, set: () => {} })) };
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, binder), autoplay: false });
  try {
    return times.map((t) => {
      timeline.seek(t);
      hosted.tick(clock += 16);
      return target.read() as number;
    });
  } finally {
    hosted.dispose();
  }
}

describe('a SMIL animation that lets go over another of its attribute', () => {
  it('shows the frozen animation beneath it, not the attribute', () => {
    const body = '<rect id="r" x="0" width="10" height="10"><animate attributeName="x" from="0" to="10" dur="1s" fill="freeze"/>'
      + '<animate attributeName="x" from="20" to="30" begin="1s" dur="2s"/></rect>';
    expect(played(body, 'r.x', 0, [500, 2000, 3500, 1500, 5000])).toEqual([5, 25, 10, 22.5, 10].map((x) => expect.closeTo(x, 5)));
  });

  it('shows the topmost of several frozen beneath it', () => {
    const body = '<rect id="r" x="0" width="10" height="10"><animate attributeName="x" from="0" to="10" dur="1s" fill="freeze"/>'
      + '<animate attributeName="x" from="40" to="50" begin="0.5s" dur="1.5s" fill="freeze"/>'
      + '<animate attributeName="x" from="100" to="200" begin="2.5s" dur="0.5s"/></rect>';
    expect(played(body, 'r.x', 0, [2200, 2750, 4000])).toEqual([50, 150, 50].map((x) => expect.closeTo(x, 5)));
  });

  it('adds what the additive animations frozen beneath it add', () => {
    const add = '<animate attributeName="x" by="5" dur="1s" begin="0.5s" additive="sum" fill="freeze"/>';
    const over = '<animate attributeName="x" from="20" to="30" begin="2s" dur="1s"/>';
    expect(played(`<rect id="r" x="0" width="10" height="10">${add}${over}</rect>`, 'r.x', 0, [2500, 3500])).toEqual([25, 5].map((x) => expect.closeTo(x, 5)));
    const frozen = '<animate attributeName="x" from="0" to="10" dur="1s" fill="freeze"/>';
    expect(played(`<rect id="r" x="0" width="10" height="10">${frozen}${add}${over}</rect>`, 'r.x', 0, [1000, 2500, 3500, 5000]))
      .toEqual([12.5, 25, 15, 15].map((x) => expect.closeTo(x, 5)));
  });
});
