import './tokenChain.browser.test.css';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LENS_DEFAULTS, type LensIds, type LensSettings, type LensSource } from '@weasel-js/labkit/loupe';
import { readLinkedSources } from '@weasel-js/svg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createOverrides } from '@weasel-js/forge/testing/frame';
import { createCssVarsState, CssVarsStateContext, scopeOf } from '@weasel-js/forge/testing/shell';
import type { ForgeComparison } from './conditions';
import { colorAt, INLINE, contrastAt, NEEDS_LIVE, tokenChain, TokenReadout, type ColorAt } from '@weasel-js/forge/testing/loupe';

// jsdom resolves no var() and lays nothing out, so where a color comes from is a real browser's question.

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

/** A story host holding a box and a line of text, its host id `fg-tc`. */
function story(attrs = ''): HTMLElement {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="fg-tc-root" data-fg-host="fg-tc" ${attrs}><div class="fg-tc-box"></div><p class="fg-tc-text">Hello</p></div>`,
  );
  return document.querySelector('.fg-tc-root') as HTMLElement;
}

/** A linked stylesheet of `css`, loaded. */
async function linked(css: string): Promise<HTMLLinkElement> {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = URL.createObjectURL(new Blob([css], { type: 'text/css' }));
  await new Promise((done, fail) => {
    link.onload = done;
    link.onerror = fail;
    document.head.append(link);
  });
  return link;
}

const centerOf = (el: Element | Range) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** The range of `el`'s own text, whose rects are where it is drawn. */
function rangeOf(el: Element): Range {
  const range = document.createRange();
  range.selectNodeContents(el.firstChild!);
  return range;
}

/** What `colorAt` names at the point, where it names a color. */
function named(point: { x: number; y: number }, root: HTMLElement): ColorAt {
  const at = colorAt(point, root);
  expect(at).toHaveProperty('property');
  return at as ColorAt;
}

const boxColor = (root: HTMLElement): ColorAt => named(centerOf(root.querySelector('.fg-tc-box')!), root);

describe('tokenChain', () => {
  it('follows background-color through two tokens to a literal', () => {
    const at = boxColor(story());
    expect(at).toMatchObject({ property: 'background-color', value: 'rgb(245, 245, 246)' });
    const chain = tokenChain(at);
    expect(chain.map((l) => l.property)).toEqual(['background-color', '--wzl-bg', '--wzl-gray-50']);
    expect(chain.map((l) => l.declared)).toEqual(['var(--wzl-bg)', 'var(--wzl-gray-50)', '#f5f5f6']);
    expect(chain[1]?.selector).toBe('.fg-tc-root');
  });

  it('takes the dark block’s declaration under data-wzl-mode="dark"', () => {
    const at = boxColor(story('data-wzl-mode="dark"'));
    expect(at.value).toBe('rgb(24, 24, 27)');
    const chain = tokenChain(at);
    expect(chain.map((l) => l.property)).toEqual(['background-color', '--wzl-bg', '--wzl-gray-900']);
    expect(chain[1]?.selector).toBe('.fg-tc-root[data-wzl-mode="dark"]');
  });

  it('takes a vars-panel override over the stylesheet', () => {
    const root = story();
    const overrides = createOverrides(document, scopeOf('fg-tc'));
    try {
      overrides.set('--wzl-bg', '#abcdef');
      const at = boxColor(root);
      expect(at.value).toBe('rgb(171, 205, 239)');
      const chain = tokenChain(at);
      expect(chain.map((l) => [l.property, l.declared])).toEqual([
        ['background-color', 'var(--wzl-bg)'],
        ['--wzl-bg', '#abcdef'],
      ]);
      expect(chain[1]?.element).toBe(root);
    } finally {
      overrides.dispose();
    }
  });

  it('reads the text under the point by its color, through its token', () => {
    const root = story();
    const range = document.createRange();
    range.selectNodeContents(root.querySelector('.fg-tc-text')!.firstChild!);
    const at = named(centerOf(range), root);
    expect(at).toMatchObject({ property: 'color', element: root.querySelector('.fg-tc-text') });
    expect(tokenChain(at).map((l) => l.property)).toEqual(['color', '--wzl-fg', '--wzl-gray-900']);
  });

  it('takes an inline declaration over every rule', () => {
    const root = story();
    root.querySelector<HTMLElement>('.fg-tc-box')!.style.setProperty('background-color', 'var(--wzl-gray-900)');
    const chain = tokenChain(boxColor(root));
    expect(chain.map((l) => [l.property, l.selector])).toEqual([
      ['background-color', INLINE],
      ['--wzl-gray-900', '.fg-tc-root'],
    ]);
  });

  it('leaves out a sheet whose own media list holds nowhere', () => {
    const root = story();
    const sheet = document.createElement('style');
    sheet.media = '(max-width: 1px)';
    sheet.textContent = '.fg-tc-root { --wzl-bg: red; }';
    document.head.append(sheet);
    try {
      const chain = tokenChain(boxColor(root));
      expect(chain.map((l) => l.declared)).toEqual(['var(--wzl-bg)', 'var(--wzl-gray-50)', '#f5f5f6']);
    } finally {
      sheet.remove();
    }
  });

  /** The chain of a `.fg-tc-aim` in `body` under `css`, as the properties after the first. */
  function tokensUnder(css: string, body: string): string[] {
    const sheet = document.createElement('style');
    sheet.textContent = `:root { --wzl-one: rgb(1, 1, 1); --wzl-two: rgb(2, 2, 2); --wzl-three: rgb(3, 3, 3) } ${css}`;
    document.head.append(sheet);
    document.body.insertAdjacentHTML('beforeend', body);
    const element = document.querySelector('.fg-tc-aim')!;
    const value = getComputedStyle(element).color;
    try {
      const chain = tokenChain({ element, property: 'color', value });
      // Whatever the chain names has to be the color the browser shows.
      expect(chain.at(-1)?.declared).toBe(value);
      return chain.slice(1).map((l) => l.property);
    } finally {
      sheet.remove();
    }
  }

  const PLAIN = '.fg-tc-aim { color: var(--wzl-one) }';

  it.each([
    ['outside it', '<p class="fg-tc-aim">Hi</p>', '--wzl-one'],
    ['inside it', '<div class="card"><p class="fg-tc-aim">Hi</p></div>', '--wzl-two'],
    ['past its limit', '<div class="card"><div class="slot"><p class="fg-tc-aim">Hi</p></div></div>', '--wzl-one'],
    ['in a scope inside its limit', '<div class="card"><div class="slot"><div class="card"><p class="fg-tc-aim">Hi</p></div></div></div>', '--wzl-two'],
  ])('credits a rule in an @scope to an element %s only where the scope holds it', (_name, body, token) => {
    expect(tokensUnder(`${PLAIN} @scope (.card) to (.slot) { .fg-tc-aim { color: var(--wzl-two) } }`, body)).toEqual([token]);
  });

  it.each([
    [':scope as the root', '@scope (.card) { :scope > .fg-tc-aim { color: var(--wzl-two) } }', '--wzl-two'],
    [':scope as the root, not a parent inside it', '@scope (.page) { :scope > .fg-tc-aim { color: var(--wzl-two) } }', '--wzl-one'],
    ['& as the root', '@scope (.card) { & > .fg-tc-aim { color: var(--wzl-two) } }', '--wzl-two'],
    ['a selector opening on a combinator', '@scope (.card) { > .fg-tc-aim { color: var(--wzl-two) } }', '--wzl-two'],
    ['a limit relative to the root', '@scope (.card) to (> .fg-tc-aim) { .fg-tc-aim { color: var(--wzl-two) } }', '--wzl-one'],
    ['the nearer of two roots, over source order', '@scope (.card) { .fg-tc-aim { color: var(--wzl-two) } } @scope (.page) { .fg-tc-aim { color: var(--wzl-three) } }', '--wzl-two'],
    ['nested scopes that both hold', '@scope (.page) { @scope (.card) { .fg-tc-aim { color: var(--wzl-two) } } }', '--wzl-two'],
    ['nested scopes the outer of which does not', '@scope (.other) { @scope (.card) { .fg-tc-aim { color: var(--wzl-two) } } }', '--wzl-one'],
    ['no start, in a sheet of the head', '@scope { .fg-tc-aim { color: var(--wzl-two) } }', '--wzl-one'],
  ])('reads %s in an @scope', (_name, css, token) => {
    expect(tokensUnder(`${PLAIN} ${css}`, '<div class="page"><div class="card"><p class="fg-tc-aim">Hi</p></div></div>')).toEqual([token]);
  });

  it.each([
    ['in a quoted value, under a parent it does not name', '.card { [title="a & b"] { color: var(--wzl-two) } }'],
    ['escaped in a class name, under a parent it does not name', '.card { .c\\&d { color: var(--wzl-two) } }'],
    ['quoted beside one that names the parent', '.card { & > [title="a & b"] { color: var(--wzl-two) } }'],
    ['quoted in an @scope', '@scope (.card) { > [title="a & b"] { color: var(--wzl-two) } }'],
  ])('takes an ampersand %s as text', (_name, css) => {
    expect(tokensUnder(`${PLAIN} ${css}`, '<div class="card"><p class="fg-tc-aim c&amp;d" title="a &amp; b">Hi</p></div>')).toEqual(['--wzl-two']);
  });

  /** The chain after its first link for the `property` of the `<i>` in `body`, which has to end on the color it shows. */
  function behind(property: ColorAt['property'], body: string): string[] {
    document.body.insertAdjacentHTML('beforeend', `<div style="--one: rgb(1, 1, 1); --two: rgb(2, 2, 2)">${body}</div>`);
    const element = document.querySelector('i')!;
    const value = getComputedStyle(element).getPropertyValue(property);
    const chain = tokenChain({ element, property, value });
    expect(chain.at(-1)?.declared).toBe(value);
    return chain.slice(1).map((l) => l.property);
  }

  it.each([
    ['of a background, on the element', 'background-color', '<i style="background: currentColor; color: var(--one)"></i>', ['color', '--one']],
    ['of a background, inherited', 'background-color', '<b style="color: var(--one)"><i style="background: CURRENTCOLOR"></i></b>', ['color', '--one']],
    [
      'in a custom property, which means the color of the element using it',
      'background-color',
      '<b style="--fill: currentColor; color: var(--two)"><i style="background: var(--fill); color: var(--one)"></i></b>',
      ['--fill', 'color', '--one'],
    ],
    [
      'of an inherited text fill, which stays a keyword',
      '-webkit-text-fill-color',
      '<b style="-webkit-text-fill-color: currentColor; color: var(--two)"><i style="color: var(--one)"></i></b>',
      ['color', '--one'],
    ],
    ['of color itself, which is the inherited one', 'color', '<b style="color: var(--one)"><i style="color: currentColor"></i></b>', ['color', '--one']],
    [
      'of color itself through a custom property',
      'color',
      '<b style="--ink: currentColor; color: var(--one)"><i style="color: var(--ink)"></i></b>',
      ['--ink', 'color', '--one'],
    ],
    ['as a fallback that does not apply', 'background-color', '<i style="background: var(--one, currentColor); color: var(--two)"></i>', ['--one']],
    ['inside another name', 'background-color', '<i style="--currentcolor: var(--one); background: var(--currentcolor); color: var(--two)"></i>', ['--currentcolor', '--one']],
  ] as const)('follows currentColor %s', (_name, property, body, tokens) => {
    expect(behind(property, body)).toEqual(tokens);
  });

  it.each([
    ['in a rule', '.fg-tc-aim { background: var(--wzl-one); background-size: cover }', 'var(--wzl-one)', 'rgb(1, 1, 1)'],
    ['in a nested rule', '.outer { & .fg-tc-aim { background: var(--wzl-one); background-size: cover } }', 'var(--wzl-one)', 'rgb(1, 1, 1)'],
    ['written twice, the important one standing', '.fg-tc-aim { background: var(--wzl-two) !important; background: var(--wzl-one); background-size: cover !important }', 'var(--wzl-two)', 'rgb(2, 2, 2)'],
    ['over a weaker rule that keeps its text', 'p { background-color: var(--wzl-two) } .fg-tc-aim { background: var(--wzl-one); background-size: cover }', 'var(--wzl-one)', 'rgb(1, 1, 1)'],
  ])('follows a background a longhand partly overrides, %s', (_name, css, declared, value) => {
    const sheet = document.createElement('style');
    sheet.textContent = `:root { --wzl-one: rgb(1, 1, 1); --wzl-two: rgb(2, 2, 2) } ${css}`;
    document.head.append(sheet);
    try {
      document.body.insertAdjacentHTML('beforeend', '<div class="outer"><p class="fg-tc-aim">Hi</p></div>');
      const element = document.querySelector('.fg-tc-aim')!;
      expect(getComputedStyle(element).backgroundColor).toBe(value);
      const at: ColorAt = { element, property: 'background-color', value };
      // Twice: the source is read once, and each rule's text asked for on every read.
      for (let i = 0; i < 2; i += 1) expect(tokenChain(at).map((l) => l.declared)).toEqual([declared, value]);
    } finally {
      sheet.remove();
    }
  });

  it('follows a background a longhand partly overrides in the style attribute', () => {
    expect(behind('background-color', '<i style="background: var(--one); background-size: cover"></i>')).toEqual(['--one']);
  });

  it('follows one in a linked sheet once its source is fetched, a chain read before then notwithstanding', async () => {
    const css = ':root { --wzl-one: rgb(1, 1, 1) } .fg-tc-aim { background: var(--wzl-one); background-size: cover }';
    const link = await linked(css);
    try {
      document.body.insertAdjacentHTML('beforeend', '<p class="fg-tc-aim">Hi</p>');
      const at: ColorAt = { element: document.querySelector('.fg-tc-aim')!, property: 'background-color', value: 'rgb(1, 1, 1)' };
      expect(tokenChain(at)).toEqual([]);
      await readLinkedSources([link.sheet!]);
      expect(tokenChain(at).map((l) => l.declared)).toEqual(['var(--wzl-one)', 'rgb(1, 1, 1)']);
    } finally {
      link.remove();
    }
  });

  /** The tokens behind the color of `pick`'s element, under `outer` in the page and `inner` in a host's shadow root. */
  function acrossTrees(outer: string, inner: string, pick: (host: Element, root: ShadowRoot) => Element): string[] {
    const sheet = document.createElement('style');
    sheet.textContent = `:root { --wzl-one: rgb(1, 1, 1); --wzl-two: rgb(2, 2, 2) } ${outer}`;
    document.head.append(sheet);
    const host = document.createElement('div');
    host.className = 'fg-tc-shadow-host';
    host.innerHTML = '<p class="label">Slotted</p>';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${inner}</style><div class="card"><p class="inside">Inside</p><slot></slot></div><p class="outside">Outside</p>`;
    document.body.append(host);
    const element = pick(host, root);
    const value = getComputedStyle(element).color;
    try {
      const chain = tokenChain({ element, property: 'color', value });
      // Whatever the chain names has to be the color the browser shows.
      expect(chain.at(-1)?.declared).toBe(value);
      return chain.slice(1).map((l) => l.property);
    } finally {
      sheet.remove();
      host.remove();
    }
  }

  const inside = (_host: Element, root: ShadowRoot) => root.querySelector('.inside')!;
  const outside = (_host: Element, root: ShadowRoot) => root.querySelector('.outside')!;
  const label = (host: Element) => host.querySelector('.label')!;
  const itself = (host: Element) => host;
  const BASE = 'p { color: var(--wzl-one) }';

  it.each([
    ['an explicit root', '@scope (.card) { p { color: var(--wzl-two) } }', inside, '--wzl-two'],
    ['an explicit root elsewhere in the tree', '@scope (.card) { .outside { color: var(--wzl-two) } }', outside, '--wzl-one'],
    ['no root, whose sheet stands in the host', '@scope { p { color: var(--wzl-two) } }', inside, '--wzl-two'],
    ['the host as root', '@scope (:host) { p { color: var(--wzl-two) } }', inside, '--wzl-two'],
    ['the host as root, read as :scope', '@scope (:host) { :scope > p { color: var(--wzl-two) } }', outside, '--wzl-two'],
    ['the host as root, not as a parent further up', '@scope (:host) { :scope > p { color: var(--wzl-two) } }', inside, '--wzl-one'],
    ['a scope inside the host’s', '@scope (:host) { @scope (.card) { p { color: var(--wzl-two) } } }', inside, '--wzl-two'],
    ['the host as root, up to a limit', '@scope (:host) to (.card) { p { color: var(--wzl-two) } }', inside, '--wzl-one'],
  ])('credits a rule in a shadow sheet’s @scope with %s', (_name, css, pick, token) => {
    expect(acrossTrees('', `${BASE} ${css}`, pick)).toEqual([token]);
  });

  it.each([
    ['::slotted()', '::slotted(.label) { color: var(--wzl-one) }', label, ['--wzl-one']],
    ['::slotted() of a slot its rule finds', '.card > ::slotted(p) { color: var(--wzl-one) }', label, ['--wzl-one']],
    ['::slotted() nested in the slot’s ancestor', '.card { ::slotted(p) { color: var(--wzl-one) } }', label, ['--wzl-one']],
    [':host', ':host { color: var(--wzl-one) }', itself, ['--wzl-one']],
    [':host()', ':host(.fg-tc-shadow-host) { color: var(--wzl-one) } :host(.other) { color: var(--wzl-two) }', itself, ['--wzl-one']],
    [':host-context()', ':host-context(body) { color: var(--wzl-one) } :host-context(.other) { color: var(--wzl-two) }', itself, ['--wzl-one']],
    ['a token on :host, from inside', ':host { --wzl-label: var(--wzl-one) } .inside { color: var(--wzl-label) }', inside, ['--wzl-label', '--wzl-one']],
    ['the root of an @scope at the host', '@scope (:host) { :scope { color: var(--wzl-one) } }', itself, ['--wzl-one']],
    ['no plain selector that would match the host', ':host { color: var(--wzl-one) } .fg-tc-shadow-host, * { color: var(--wzl-two) }', itself, ['--wzl-one']],
  ])('reads what a shadow sheet declares outside its tree by %s', (_name, css, pick, tokens) => {
    expect(acrossTrees('', css, pick)).toEqual(tokens);
  });

  const SLOTTED = '.card ::slotted(p.label) { color: var(--wzl-two) }';
  const HOST = ':host(div.fg-tc-shadow-host) { color: var(--wzl-two) }';
  const important = (css: string) => css.replace(') }', ') !important }');

  it.each([
    ['a slotted element', 'p { color: var(--wzl-one) }', SLOTTED, label],
    ['a host', 'div { color: var(--wzl-one) }', HOST, itself],
  ])('takes the outer tree’s rule for %s over a more specific inner one, and the inner where both are important', (_name, outer, inner, pick) => {
    expect(acrossTrees(outer, inner, pick)).toEqual(['--wzl-one']);
    expect(acrossTrees(important(outer), important(inner), pick)).toEqual(['--wzl-two']);
    expect(acrossTrees(outer, important(inner), pick)).toEqual(['--wzl-two']);
  });

  it('takes an important inline declaration over its own tree’s rules, and not over a shadow sheet’s important one', () => {
    const inline = (host: Element) => {
      const el = label(host) as HTMLElement;
      el.style.setProperty('color', 'var(--wzl-one)', 'important');
      return el;
    };
    expect(acrossTrees('p { color: var(--wzl-two) !important }', SLOTTED, inline)).toEqual(['--wzl-one']);
    expect(acrossTrees('', important(SLOTTED), inline)).toEqual(['--wzl-two']);
  });

  it('walks again when the shadow sheet that colors a slotted element changes', () => {
    const host = document.createElement('div');
    host.innerHTML = '<p class="label">Slotted</p>';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>::slotted(p) { color: var(--wzl-one, red) }</style><slot></slot>';
    document.body.append(host);
    const at: ColorAt = { element: label(host), property: 'color', value: 'rgb(255, 0, 0)' };
    expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-one, red)');
    root.querySelector('style')!.textContent = '::slotted(p) { color: var(--wzl-two, red) }';
    expect(tokenChain(at)[0]?.declared).toBe('var(--wzl-two, red)');
  });

  it('walks again when a rule inside an active @media block is replaced by one computing to the same color', () => {
    const root = story();
    const style = document.createElement('style');
    style.textContent = '@media (min-width: 1px) { .fg-tc-root .fg-tc-text { color: var(--wzl-fg) } }';
    document.head.append(style);
    try {
      const element = root.querySelector('.fg-tc-text')!;
      const at: ColorAt = { element, property: 'color', value: getComputedStyle(element).color };
      expect(tokenChain(at)[1]?.property).toBe('--wzl-fg');
      const block = style.sheet!.cssRules[0] as CSSMediaRule;
      block.deleteRule(0);
      block.insertRule('.fg-tc-root .fg-tc-text { color: var(--wzl-gray-900) }', 0);
      expect(getComputedStyle(element).color).toBe(at.value);
      expect(tokenChain(at)[1]?.property).toBe('--wzl-gray-900');
    } finally {
      style.remove();
    }
  });

  const AIM = '<div class="outer"><p class="fg-tc-aim">Hi</p></div>';
  const LAYERED = '.fg-tc-aim { color: var(--ink) }';

  it.each([
    ['the fallback where its token is unset', '.fg-tc-aim { color: var(--nope, var(--wzl-two)) }', ['--wzl-two']],
    ['the token where it is set, not its fallback', '.fg-tc-aim { color: var(--wzl-one, var(--wzl-two)) }', ['--wzl-one']],
    ['a fallback inside a fallback', '.fg-tc-aim { color: var(--nope, var(--nor, var(--wzl-three))) }', ['--wzl-three']],
    ['the fallback of a token set to one that is not', '.fg-tc-aim { --mid: var(--nope); color: var(--mid, var(--wzl-two)) }', ['--wzl-two']],
    ['the fallback of a token in a cycle', '.fg-tc-aim { --a: var(--b); --b: var(--a); color: var(--a, var(--wzl-two)) }', ['--wzl-two']],
  ])('follows only the branch of a var() that supplies the value: %s', (_name, css, tokens) => {
    expect(tokensUnder(css, AIM)).toEqual(tokens);
  });

  it.each([
    ['inherit', '.outer { color: var(--wzl-one) } .fg-tc-aim { color: inherit }', ['color', '--wzl-one']],
    ['unset', '.outer { color: var(--wzl-one) } .fg-tc-aim { color: unset }', ['color', '--wzl-one']],
    ['a var() with nothing to give', '.outer { color: var(--wzl-one) } .fg-tc-aim { color: var(--nope) }', ['color', '--wzl-one']],
    ['inherit on a custom property', '.outer { --ink: var(--wzl-one) } .fg-tc-aim { --ink: inherit; color: var(--ink) }', ['--ink', '--ink', '--wzl-one']],
    ['revert-layer, to the layer below', '@layer a, b; @layer a { .fg-tc-aim { color: var(--wzl-one) } } @layer b { .fg-tc-aim { color: revert-layer } }', ['--wzl-one']],
  ])('follows %s to where the value comes from', (_name, css, tokens) => {
    expect(tokensUnder(css, AIM)).toEqual(tokens);
  });

  it.each([
    ['an unlayered rule over a layered one of higher specificity', '@layer a { .outer .fg-tc-aim { color: var(--wzl-two) } } .fg-tc-aim { color: var(--wzl-one) }', '--wzl-one'],
    ['the later layer', '@layer a, b; @layer b { .fg-tc-aim { color: var(--wzl-one) } } @layer a { .outer .fg-tc-aim { color: var(--wzl-two) } }', '--wzl-one'],
    ['the earlier layer, where both are important', '@layer a, b; @layer a { .fg-tc-aim { color: var(--wzl-one) !important } } @layer b { .fg-tc-aim { color: var(--wzl-two) !important } }', '--wzl-one'],
    ['the unlayered of two coming to one color', '@layer a { .outer .fg-tc-aim { color: var(--wzl-same) } } :root { --wzl-same: rgb(1, 1, 1) } .fg-tc-aim { color: var(--wzl-one) }', '--wzl-one'],
  ])('credits %s', (_name, css, token) => {
    expect(tokensUnder(css, AIM)).toEqual([token]);
  });

  it.each([
    ['a token', `${LAYERED} .fg-tc-aim { --ink: var(--wzl-one) } @container (width > 1px) { .fg-tc-aim { --ink: var(--wzl-two) } }`, ['--ink', '--wzl-two']],
    ['the color itself', `${PLAIN} @container (width > 1px) { .fg-tc-aim { color: var(--wzl-two) } }`, ['--wzl-two']],
  ])('credits an @container rule setting %s where its query holds, and not where it does not', (_name, css, tokens) => {
    // Further apart than the rounding a color comparison allows.
    const sized = `:root { --wzl-two: rgb(200, 0, 0) } .outer { container-type: inline-size } ${css}`;
    expect(tokensUnder(sized, AIM)).toEqual(tokens);
    document.body.replaceChildren();
    expect(tokensUnder(sized.replace('width > 1px', 'width > 99999px'), AIM).at(-1)).toBe('--wzl-one');
  });

  it('prefers a rule known to apply over an @container one coming to the same color', () => {
    const css = `:root { --wzl-same: rgb(1, 1, 1) } ${PLAIN} @container (width > 99999px) { .fg-tc-aim { color: var(--wzl-same) } }`;
    expect(tokensUnder(`.outer { container-type: inline-size } ${css}`, AIM)).toEqual(['--wzl-one']);
  });

  it('names no rule of an ancestor for a color the browser gives the element itself, or a property that does not inherit', () => {
    const at = (html: string, css = '') => {
      document.body.innerHTML = `<style>${css}</style>${html}`;
      const element = document.querySelector('.fg-tc-aim')!;
      return tokenChain({ element, property: 'color', value: getComputedStyle(element).color }).map((l) => l.property);
    };
    expect(at('<div style="color: rgb(1, 1, 1)"><button class="fg-tc-aim">b</button></div>')).toEqual([]);
    const own = '@property --own { syntax: "<color>"; inherits: false; initial-value: rgb(9, 9, 9) }';
    expect(at('<div style="--own: rgb(1, 1, 1)"><p class="fg-tc-aim" style="color: var(--own)">b</p></div>', own)).toEqual(['color']);
  });

  it('walks again when focus changes the rule behind the same color', () => {
    document.body.innerHTML = `<style>
      .outer { --ink: var(--one); --one: rgb(1, 1, 1); --two: rgb(1, 1, 1) } .outer:focus { --ink: var(--two) }
      .fg-tc-aim { color: var(--ink) }
    </style><div class="outer" tabindex="0"><p class="fg-tc-aim">Hi</p></div>`;
    const element = document.querySelector('.fg-tc-aim')!;
    const at: ColorAt = { element, property: 'color', value: 'rgb(1, 1, 1)' };
    expect(tokenChain(at).map((l) => l.property)).toEqual(['color', '--ink', '--one']);
    document.querySelector<HTMLElement>('.outer')!.focus();
    expect(tokenChain(at).map((l) => l.property)).toEqual(['color', '--ink', '--two']);
  });

  it('walks again when the pointer comes to rest on an ancestor, with the color unchanged', async () => {
    document.body.innerHTML = `<style>
      .outer { --ink: var(--one); --one: rgb(1, 1, 1); --two: rgb(1, 1, 1) } .outer:hover { --ink: var(--two) }
      .fg-tc-aim { color: var(--ink) }
    </style><div class="outer"><p class="fg-tc-aim">Hi</p></div>`;
    const element = document.querySelector('.fg-tc-aim')!;
    const at: ColorAt = { element, property: 'color', value: 'rgb(1, 1, 1)' };
    await userEvent.unhover(document.body);
    expect(tokenChain(at).at(-1)?.property).toBe('--one');
    await userEvent.hover(element);
    expect(tokenChain(at).at(-1)?.property).toBe('--two');
  });

  it('reads a declaration written after a nested rule as its parent rule’s', () => {
    document.body.innerHTML = `<style>:root { --wzl-fg: #111 } .outer { .fg-tc-aim { margin: 0 } color: var(--wzl-fg) }</style>${AIM}`;
    const element = document.querySelector('.outer')!;
    const chain = tokenChain({ element, property: 'color', value: 'rgb(17, 17, 17)' });
    expect(chain.map((l) => [l.property, l.selector])).toEqual([['color', '.outer'], ['--wzl-fg', ':root']]);
  });

  it('reads text that takes no pointer, as it is drawn over what does', () => {
    const root = story();
    const text = root.querySelector<HTMLElement>('.fg-tc-text')!;
    text.style.pointerEvents = 'none';
    const at = colorAt(centerOf(rangeOf(text)), root);
    expect(at).toMatchObject({ property: 'color', element: text });
    expect(text.style.pointerEvents).toBe('none');
    expect(root.hasAttribute('data-fg-color-probe')).toBe(false);
  });

  it('reads text under a box that paints nothing over it, and not under one that hides it', () => {
    const root = story('style="background-color: white"');
    const text = root.querySelector('.fg-tc-text')!;
    const point = centerOf(rangeOf(text));
    const overlay = root.appendChild(document.createElement('div'));
    overlay.className = 'fg-tc-overlay';
    expect(colorAt(point, root)).toMatchObject({ property: 'color', element: text });
    expect(contrastAt('live', { within: root, point })).toHaveProperty('ratio');

    overlay.className = 'fg-tc-overlay fg-tc-overlay--opaque';
    expect(colorAt(point, root)).toMatchObject({ property: 'background-color', element: overlay });
    expect(contrastAt('live', { within: root, point })).toHaveProperty('unavailable');

    overlay.style.opacity = '0';
    expect(colorAt(point, root)).toMatchObject({ property: 'color', element: text });
  });

  it('finds no color where nothing inside the host is under the point', () => {
    const root = story();
    expect(colorAt({ x: 5, y: 5 }, root)).toBeNull();
  });
});

const IDS = { lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds;

function source(kind: 'live' | 'pixels'): LensSource<ForgeComparison> {
  return {
    kind,
    ...(kind === 'live'
      ? { produces: 'dom' }
      : { produces: 'pixels', capture: async () => ({ reason: 'no test capture' }) }),
    label: () => kind,
    status: () => true,
    subscribe: () => () => {},
    attach: () => ({ update() {}, detach() {} }),
  };
}

function mountReadout(settings: Partial<LensSettings<ForgeComparison>>, kind: 'live' | 'pixels', reticle: { x: number; y: number }) {
  const cssVars = createCssVarsState();
  cssVars.focus('story');
  render(
    <CssVarsStateContext.Provider value={cssVars}>
    <TokenReadout
      lens={IDS}
      settings={{ ...LENS_DEFAULTS, source: kind, ...settings }}
      sources={{ [kind]: source(kind) }}
      reticle={reticle}
      size={{ width: 160, height: 160 }}
      slotScale={{ x: 1, y: 1 }}
      describe={String}
      interior={null}
    />
    </CssVarsStateContext.Provider>,
  );
  return cssVars;
}

describe('TokenReadout', () => {
  it('lists the chain under the aim, and a token in it opens the CSS vars panel at that token', () => {
    const root = story();
    const cssVars = mountReadout({}, 'live', centerOf(root.querySelector('.fg-tc-box')!));
    const readout = document.querySelector('.fg-lens-token')!;
    expect(readout.textContent).toBe('background-color ← --wzl-bg ← --wzl-gray-50 ← #f5f5f6');
    const asked = vi.fn();
    const off = cssVars.subscribeReveal(asked);
    try {
      fireEvent.click(screen.getByRole('button', { name: '--wzl-bg' }));
      expect(asked).toHaveBeenCalledWith({ name: '--wzl-bg', trialId: 'story' });
    } finally {
      off();
    }
  });

  it('fetches a linked sheet to read a background a longhand partly overrides', async () => {
    const link = await linked('.fg-tc-root .fg-tc-box { background: var(--wzl-gray-900); background-size: cover }');
    try {
      mountReadout({}, 'live', centerOf(story().querySelector('.fg-tc-box')!));
      await vi.waitFor(() =>
        expect(document.querySelector('.fg-lens-token')!.textContent).toBe('background-color ← --wzl-gray-900 ← #18181b'),
      );
    } finally {
      link.remove();
    }
  });

  it('lists color again where it stands for the inherited one', () => {
    const root = story();
    const text = root.querySelector<HTMLElement>('.fg-tc-text')!;
    root.style.color = 'var(--wzl-gray-900)';
    text.style.color = 'currentColor';
    mountReadout({}, 'live', centerOf(rangeOf(text)));
    expect(document.querySelector('.fg-lens-token')!.textContent).toBe('color ← color ← --wzl-gray-900 ← #18181b');
  });

  it('ends on the color a color-mix() of one token computes to, not on the token’s literal', () => {
    const root = story();
    const text = root.querySelector<HTMLElement>('.fg-tc-text')!;
    text.style.color = 'color-mix(in srgb, var(--wzl-gray-900), white 50%)';
    mountReadout({}, 'live', centerOf(rangeOf(text)));
    expect(document.querySelector('.fg-lens-token')!.textContent).toBe(`color ← --wzl-gray-900 ← ${getComputedStyle(text).color}`);
  });

  it('ends on the color a var() with a literal fallback paints, where its token is unset', () => {
    const root = story();
    const text = root.querySelector<HTMLElement>('.fg-tc-text')!;
    text.style.color = 'var(--wzl-optional, black)';
    mountReadout({}, 'live', centerOf(rangeOf(text)));
    expect(document.querySelector('.fg-lens-token')!.textContent).toBe(`color ← ${getComputedStyle(text).color}`);
  });

  it('reads the main story through a Pixels lens that changes nothing', () => {
    const root = story();
    mountReadout({}, 'pixels', centerOf(root.querySelector('.fg-tc-box')!));
    expect(document.querySelector('.fg-lens-token')!.textContent).toContain('--wzl-gray-50');
  });

  it('says it needs a Live source over a Pixels capture of changed conditions', () => {
    const root = story();
    mountReadout({ compare: { kind: 'opposite-mode' } }, 'pixels', centerOf(root.querySelector('.fg-tc-box')!));
    expect(document.querySelector('.fg-lens-token')!.textContent).toBe(NEEDS_LIVE);
    expect(NEEDS_LIVE).toBe('Token needs a Live source for changed conditions');
  });
});
