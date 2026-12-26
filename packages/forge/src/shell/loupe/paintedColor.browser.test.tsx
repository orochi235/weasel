import './paintedColor.browser.test.css';
import { afterEach, describe, expect, it } from 'vitest';
import { colorAt, contrastAt, tokenChain } from '@weasel-js/forge/testing/loupe';

// Where a box paints, where a word is drawn, and what a hit test finds under a point are layout, which jsdom has none of.

afterEach(() => {
  document.body.replaceChildren();
});

function story(): HTMLElement {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="fg-pc-root">
      <div class="fg-pc-round"><p class="fg-pc-corner">MM</p></div>
      <div class="fg-pc-back"></div><p class="fg-pc-caption">Hi</p>
      <div class="fg-pc-blue"></div><div class="fg-pc-red"></div>
      <p class="fg-pc-gap">A          B</p>
      <p class="fg-pc-fill">Hi</p>
    </div>`,
  );
  return document.querySelector('.fg-pc-root') as HTMLElement;
}

const q = (root: Element, selector: string) => root.querySelector(selector) as HTMLElement;

/** The center of `el`'s own text as drawn. */
function textCenter(el: Element) {
  const range = document.createRange();
  range.selectNodeContents(el.firstChild!);
  const r = range.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** A client point at `x, y` in `el`'s own box. */
function inBox(el: Element, x: number, y: number) {
  const r = el.getBoundingClientRect();
  return { x: r.left + x, y: r.top + y };
}

describe('the paints at the aim', () => {
  it('leaves out a rounded box outside its curve, where text set over its corner is on the host', () => {
    const root = story();
    const round = q(root, '.fg-pc-round');
    expect(colorAt(inBox(round, 2, 150), root)).toMatchObject({ element: root, property: 'background-color' });
    const got = contrastAt('live', { within: root, point: inBox(round, 4, 4) });
    expect('ratio' in got && got.ratio).toBeCloseTo(21, 1);
  });

  it('measures a caption against the separate opaque panel behind it', () => {
    const root = story();
    const got = contrastAt('live', { within: root, point: textCenter(q(root, '.fg-pc-caption')) });
    expect('ratio' in got && got.ratio).toBeCloseTo(21, 1);
  });

  it('names a translucent panel over an opaque sibling, not the host', () => {
    const root = story();
    expect(colorAt(inBox(q(root, '.fg-pc-blue'), 60, 40), root)).toMatchObject({
      element: q(root, '.fg-pc-red'),
      property: 'background-color',
    });
  });

  it('finds the background in the gap between two words of one run', () => {
    const root = story();
    const point = textCenter(q(root, '.fg-pc-gap'));
    expect(colorAt(point, root)).toMatchObject({ element: root, property: 'background-color' });
    expect(contrastAt('live', { within: root, point })).toEqual({ unavailable: 'No text under the aim' });
  });

  it('names the text fill that paints the text, and follows its declaration', () => {
    const root = story();
    const fill = q(root, '.fg-pc-fill');
    const at = colorAt(textCenter(fill), root);
    expect(at).toMatchObject({ element: fill, property: '-webkit-text-fill-color', value: 'rgb(0, 0, 255)' });
    expect(at && 'property' in at ? tokenChain(at)[0] : null).toMatchObject({ property: '-webkit-text-fill-color', declared: 'blue' });
  });
});
