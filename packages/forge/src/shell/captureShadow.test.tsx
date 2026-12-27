import { afterEach, describe, expect, it } from 'vitest';
import { captureHost } from './storyMarks';

const parse = (markup: string) => new DOMParser().parseFromString(markup, 'image/svg+xml');

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn();
});

function mounted(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  cleanups.push(() => host.remove());
  return host;
}

/** The capture's text, in document order, with runs of whitespace as one space. */
const textOf = (markup: string) => (parse(markup).querySelector('[data-fg-capture] > :not(style, [data-fg-backdrop])')?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('captureHost with web components', () => {
  it("runs none of a custom element's code for its copy", async () => {
    const calls: string[] = [];
    customElements.define(
      'x-subscribes',
      class extends HTMLElement {
        constructor() {
          super();
          calls.push('constructed');
        }
        connectedCallback() {
          calls.push('connected');
        }
      },
    );
    const host = mounted('<x-subscribes>text</x-subscribes>');
    host.querySelector('x-subscribes')!.attachShadow({ mode: 'open' }).innerHTML = '<x-subscribes></x-subscribes><slot></slot>';
    const live = calls.splice(0);
    expect(live.length).toBeGreaterThan(0);
    const { markup } = await captureHost(host);
    expect(textOf(markup)).toBe('text');
    expect(calls).toEqual([]);
  });

  it("pictures an open shadow root's content, with each slot showing what is assigned to it", async () => {
    const host = mounted('<x-card><b slot="title">Title</b>body <i>text</i><span slot="unused">gone</span></x-card>');
    const card = host.querySelector('x-card')!;
    card.attachShadow({ mode: 'open' }).innerHTML =
      '<header><slot name="title"></slot></header><main><slot></slot></main><footer><slot name="foot">fallback</slot></footer>';
    const markup = (await captureHost(host)).markup;
    expect(parse(markup).getElementsByTagName('parsererror')).toHaveLength(0);
    const pictured = parse(markup).querySelector('x-card');
    const parts = ['header', 'main', 'footer'].map((name) => pictured?.querySelector(name)?.textContent);
    expect(parts).toEqual(['Title', 'body text', 'fallback']);
    // A light child no slot takes is not shown live, so not pictured.
    expect(markup).not.toContain('gone');
    // The live tree is left as it was.
    expect(card.childNodes).toHaveLength(4);
  });

  it('pictures shadow roots inside shadow roots, and inside slotted content', async () => {
    const host = mounted('<x-outer><x-inner>slotted</x-inner></x-outer>');
    const outer = host.querySelector('x-outer')!;
    const inner = host.querySelector('x-inner')!;
    outer.attachShadow({ mode: 'open' }).innerHTML = '<x-deep></x-deep>[<slot></slot>]';
    outer.shadowRoot!.querySelector('x-deep')!.attachShadow({ mode: 'open' }).textContent = 'deep ';
    inner.attachShadow({ mode: 'open' }).innerHTML = '(<slot></slot>)';
    expect(textOf((await captureHost(host)).markup)).toBe('deep [(slotted)]');
  });

  it('pictures a form control inside a shadow root as the user left it', async () => {
    const host = mounted('<x-field></x-field>');
    const root = host.querySelector('x-field')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<input value="default">';
    root.querySelector('input')!.value = 'typed';
    const input = parse((await captureHost(host)).markup).getElementsByTagName('input')[0];
    expect(input?.getAttribute('value')).toBe('typed');
  });

  it('writes on a flattened element only what it computes beyond a bare element of its tag', async () => {
    const host = mounted('<x-plain></x-plain>');
    host.querySelector('x-plain')!.attachShadow({ mode: 'open' }).innerHTML =
      '<span class="plain">plain</span><span class="hidden" style="visibility: hidden">hidden</span>';
    const pictured = parse((await captureHost(host)).markup);
    const plain = pictured.querySelector('.plain');
    expect(plain?.hasAttribute('data-fg-flat')).toBe(true);
    expect(plain?.getAttribute('style')).toBeNull();
    expect(pictured.querySelector('.hidden')?.getAttribute('style')).toBe('visibility: hidden !important;');
  });

  it('leaves a closed shadow root out, which no script can read', async () => {
    const host = mounted('<x-sealed>light</x-sealed>');
    host.querySelector('x-sealed')!.attachShadow({ mode: 'closed' }).innerHTML = 'sealed';
    expect(textOf((await captureHost(host)).markup)).toBe('light');
  });
});
