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

const q = (root: ParentNode, selector: string) => root.querySelector(selector) as HTMLElement;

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

describe('what the probe reaches', () => {
  /** A white host holding a component whose open shadow root draws a label in its own rule's color. */
  function shadowStory(): { root: HTMLElement; label: HTMLElement } {
    document.body.insertAdjacentHTML('beforeend', '<div class="fg-pc-root"><div class="fg-pc-host"></div></div>');
    const root = document.querySelector('.fg-pc-root') as HTMLElement;
    const shadow = q(root, '.fg-pc-host').attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<style>.fg-pc-in { color: var(--fg-pc-ink); font-size: 30px; pointer-events: none; }</style><span class="fg-pc-in">inside</span>';
    return { root, label: shadow.querySelector('.fg-pc-in') as HTMLElement };
  }

  it('reads text drawn inside an open shadow root by its own tree’s rules, inherited through its host', () => {
    const { root, label } = shadowStory();
    const at = colorAt(textCenter(label), root);
    expect(at).toMatchObject({ element: label, property: 'color', value: 'rgb(0, 128, 0)' });
    const chain = at && 'property' in at ? tokenChain(at) : [];
    expect(chain.map((l) => [l.property, l.declared])).toEqual([
      ['color', 'var(--fg-pc-ink)'],
      ['--fg-pc-ink', 'rgb(0, 128, 0)'],
    ]);
    expect(chain[1]?.element).toBe(root);
    const got = contrastAt('live', { within: root, point: textCenter(label) });
    expect(got).toHaveProperty('ratio');
    // The probe's sheet is gone from the root once the hit test is over.
    expect((label.getRootNode() as ShadowRoot).adoptedStyleSheets).toHaveLength(0);
  });

  it('reads an overlay that keeps the pointer off with an inline important rule, and leaves its style as it was', () => {
    const root = story();
    const caption = q(root, '.fg-pc-caption');
    const overlay = root.appendChild(document.createElement('div'));
    const style = 'left: 200px; top: 20px; width: 180px; height: 80px; background-color: rgb(0, 128, 0); pointer-events: none !important';
    overlay.setAttribute('style', style);
    expect(colorAt(textCenter(caption), root)).toMatchObject({ element: overlay, property: 'background-color' });
    expect(overlay.getAttribute('style')).toBe(style);
  });
});

describe('paint without an ordinary element box', () => {
  it.each([1, 0.5])('reads nested boxless text in a group at opacity %s', (opacity) => {
    const root = story();
    const caption = q(root, '.fg-pc-caption');
    caption.style.opacity = String(opacity);
    caption.innerHTML = '<span style="display: contents"><span style="display: contents; color: black">Save</span></span>';
    const text = caption.querySelector('span > span') as HTMLElement;
    expect(colorAt(textCenter(text), root)).toMatchObject({ element: text, property: 'color' });
    expect(contrastAt('live', { within: root, point: textCenter(text) })).toHaveProperty('ratio');
  });

  it.each([1, 0.5])('includes a transparent backdrop filter at opacity %s', (opacity) => {
    const root = story();
    const caption = q(root, '.fg-pc-caption');
    const overlay = root.appendChild(document.createElement('div'));
    overlay.style.cssText = `inset: 0; backdrop-filter: invert(1); opacity: ${opacity}`;
    const point = textCenter(caption);
    expect(colorAt(point, root)).toMatchObject({ element: overlay, undetermined: true });
    expect(contrastAt('live', { within: root, point })).toHaveProperty('unavailable');
  });

  it.each([1, 0.5])('accounts for native input text at opacity %s and reads the background when empty', (opacity) => {
    const root = story();
    const input = root.appendChild(document.createElement('input'));
    input.style.cssText = `inset: 0 auto auto 0; background: white; opacity: ${opacity}`;
    input.value = 'Save';
    const point = inBox(input, 12, 8);
    expect(colorAt(point, root)).toMatchObject({ element: input, undetermined: true });
    expect(contrastAt('live', { within: root, point })).toHaveProperty('unavailable');
    input.value = '';
    expect(colorAt(point, root)).toMatchObject({ element: input, property: 'background-color' });
  });
});

it('includes a painted overlay with an important ID rule and restores its absent style attribute', () => {
  const root = story();
  const css = root.appendChild(document.createElement('style'));
  css.textContent = '#probe-cover { inset: 0; background: green; pointer-events: none !important; }';
  const overlay = root.appendChild(document.createElement('div'));
  overlay.id = 'probe-cover';
  expect(colorAt(inBox(root, 10, 10), root)).toMatchObject({ element: overlay, property: 'background-color' });
  expect(overlay.hasAttribute('style')).toBe(false);
});

it('decides text occlusion before applying a group fade', () => {
  const root = story();
  const caption = q(root, '.fg-pc-caption');
  const group = root.appendChild(document.createElement('div'));
  group.style.cssText = 'inset: 0; opacity: 0.5';
  caption.style.cssText = 'position: absolute; top: 20px; left: 20px; margin: 0';
  const cover = document.createElement('div');
  cover.style.cssText = 'position: absolute; inset: 0; background: white';
  group.append(caption, cover);
  const point = textCenter(caption);
  expect(contrastAt('live', { within: root, point })).toEqual({ unavailable: 'No text under the aim' });
  cover.style.opacity = '0.5';
  expect(contrastAt('live', { within: root, point })).toHaveProperty('ratio');
});

describe('generated boxes in the paint stack', () => {
  const fixture = (rules = '', shadow = false) => {
    const root = document.createElement('div');
    root.style.cssText = 'position:relative; width:300px; height:200px; background:white; color:black';
    document.body.append(root);
    const tree = shadow ? root.attachShadow({ mode: 'open' }) : root;
    tree.innerHTML = `<style>
      .card { position:relative; width:100px; height:80px; background:white }
      .card::after { content:""; position:absolute; inset:0 -30px 0 50px; background:red; ${rules} }
      .label { position:absolute; z-index:1; left:60px; top:20px; font-size:24px }
      </style><div class="card"><span class="label">Hi</span></div>`;
    return { root, tree, card: q(tree, '.card'), label: q(tree, '.label') };
  };

  it('distinguishes a generated patch from its own card and finds it beyond the card', () => {
    const { root, card } = fixture();
    expect(document.elementsFromPoint(inBox(card, 110, 10).x, inBox(card, 110, 10).y)).toContain(card);
    expect(colorAt(inBox(card, 70, 10), root)).toEqual({ element: card, undetermined: true });
    expect(colorAt(inBox(card, 110, 10), root)).toEqual({ element: card, undetermined: true });
    expect(colorAt(inBox(card, 20, 10), root)).toMatchObject({ element: card, value: 'rgb(255, 255, 255)' });
  });

  it('composites a translucent generated box behind a positioned child for Contrast', () => {
    const { root, label } = fixture('opacity:0.5;');
    const got = contrastAt('live', { within: root, point: textCenter(label) });
    expect('ratio' in got && got.ratio).toBeCloseTo(8.62, 1);
  });

  it('leaves generated text undetermined', () => {
    const { root, card } = fixture('content:"Generated";');
    expect(colorAt(inBox(card, 60, 10), root)).toEqual({ element: card, undetermined: true });
  });

  it('includes pointer-transparent generated boxes in open shadow roots and restores the probe state', () => {
    const { root, tree, card } = fixture('pointer-events:none;', true);
    const shadow = tree as ShadowRoot;
    const sheet = new CSSStyleSheet();
    shadow.adoptedStyleSheets = [sheet];
    card.setAttribute('style', 'color: black');
    root.setAttribute('data-fg-color-probe', 'held');
    const before = [...document.adoptedStyleSheets];
    expect(colorAt(inBox(card, 110, 10), root)).toEqual({ element: card, undetermined: true });
    expect(card.getAttribute('style')).toBe('color: black');
    expect(card.hasAttribute('data-fg-color-part')).toBe(false);
    expect(root.getAttribute('data-fg-color-probe')).toBe('held');
    expect(shadow.adoptedStyleSheets).toEqual([sheet]);
    expect(document.adoptedStyleSheets).toEqual(before);
  });
});
