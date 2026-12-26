import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${body}</svg>`;
const read = (body: string) => {
  const result = parseSvg(svg(body));
  return { ...result, tracks: (result.clip?.tracks ?? []) as ClipSampledTrack[] };
};

describe('what a SMIL animation animates', () => {
  it('leaves out, warned, an animation whose href names another document, rather than animating its parent', () => {
    const { clip, warnings, animatedTransforms } = read(
      '<rect id="r" width="1" height="1"><animate attributeName="x" href="other.svg#shape" from="0" to="5" dur="1s"/>'
      + '<animateTransform attributeName="transform" xlink:href="other.svg#shape" type="translate" from="0" to="5" dur="1s"/></rect>',
    );
    expect(clip).toBeUndefined();
    expect(animatedTransforms).toBeUndefined();
    expect(warnings).toEqual(expect.arrayContaining([
      '<animate attributeName="x"> on other.svg#shape names an element outside this document; it is not imported',
    ]));
  });
});
