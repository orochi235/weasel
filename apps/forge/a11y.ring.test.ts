import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Browser, finishing, unringed } from './a11y.ring';

const focusOf = HTMLElement.prototype.focus;

/** Tab moves through `order`, as the page's tab order would, then leaves the document. */
const keyboard = (order: () => HTMLElement[]): Browser => ({
  page: { screenshot: async () => 'the same pixels focused or not' },
  userEvent: {
    keyboard: async () => {
      const stops = order();
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const next = stops[at + 1];
      if (next) focusOf.call(next);
      else (document.activeElement as HTMLElement | null)?.blur();
    },
  },
});

const button = (name: string, ringed: boolean) => {
  const el = document.createElement('button');
  el.textContent = name;
  // An unringed one takes away the outline jsdom's own sheet draws on focus, as a story's styles would.
  el.style.outlineStyle = 'none';
  if (ringed) {
    el.addEventListener('focus', () => { el.style.outlineStyle = 'solid'; });
    el.addEventListener('blur', () => { el.style.outlineStyle = 'none'; });
  }
  return el;
};

let host: HTMLElement;
const proto = Element.prototype as { getAnimations?: () => Animation[] };
const hadAnimations = 'getAnimations' in proto;

beforeEach(() => {
  if (!hadAnimations) proto.getAnimations = () => [];
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(() => {
  vi.restoreAllMocks();
  if (!hadAnimations) delete proto.getAnimations;
  document.body.replaceChildren();
});

describe('unringed', () => {
  it('judges a stop it could not list before tabbing', async () => {
    const ringed = button('ringed', true);
    host.append(ringed);
    let late: HTMLElement | null = null;
    // A stop that appears once the first is focused, as a revealed control does.
    ringed.addEventListener('focus', () => { late ??= host.appendChild(button('late', false)); });
    const start = () => [...document.querySelectorAll<HTMLElement>('button')];
    expect(await unringed(host, keyboard(() => [...start(), ...(late ? [late] : [])]))).toEqual(['<button> "late"']);
  });

  it('reads each stop unfocused as it is when Tab reaches it, not as it was before tabbing', async () => {
    const tab = button('tab', true);
    const panel = button('panel', false);
    // Focusing the tab restyles the stop after it for good, as a tab list that selects on focus does.
    tab.addEventListener('focus', () => { panel.style.color = 'red'; });
    host.append(tab, panel);
    const start = () => document.querySelector<HTMLElement>('button')!;
    expect(await unringed(host, keyboard(() => [start(), tab, panel]))).toEqual(['<button> "panel"']);
  });

  it('waits for a ring on a pseudo-element to fade in before picturing it', async () => {
    const seam = button('seam', false);
    host.append(seam);
    let drawn = false;
    const fade = {
      playState: 'running',
      playbackRate: 1,
      timeline: document.timeline,
      effect: { getComputedTiming: () => ({ endTime: 100 }) },
      finished: new Promise<void>((resolve) => setTimeout(() => { drawn = true; resolve(); }, 10)),
    } as unknown as Animation;
    // Only a subtree read lists a pseudo-element's animations.
    seam.getAnimations = (options?: GetAnimationsOptions) => (options?.subtree ? [fade] : []);
    const start = () => document.querySelector<HTMLElement>('button')!;
    const browser = keyboard(() => [start(), seam]);
    browser.page.screenshot = async () => (drawn && document.activeElement === seam ? 'ring' : 'plain');
    expect(await unringed(host, browser)).toEqual([]);
  });

  // jsdom never scrolls, so this asserts the proxy: every focus the sweep moves itself leaves the page where it is.
  it('keeps the page where Tab scrolled it while comparing a stop focused and not', async () => {
    const options: unknown[] = [];
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, o?: FocusOptions) {
      options.push(o);
      focusOf.call(this, o);
    });
    host.append(button('bare', false));
    const start = () => document.querySelector<HTMLElement>('button')!;
    await unringed(host, keyboard(() => [start(), host.querySelector('button')!]));
    expect(options.length).toBeGreaterThan(0);
    expect(options.every((o) => (o as FocusOptions | undefined)?.preventScroll === true)).toBe(true);
  });

  it('carries on past a stop outside the host to the host stops after it', async () => {
    const first = button('first', true);
    const last = button('last', false);
    host.append(first, last);
    const portal = document.body.appendChild(button('portal', true));
    const start = () => document.querySelector<HTMLElement>('button')!;
    expect(await unringed(host, keyboard(() => [start(), first, portal, last]))).toEqual(['<button> "last"']);
  });

  it('reports a stop outside the host that draws no ring', async () => {
    const first = button('first', true);
    host.append(first);
    const portal = document.body.appendChild(button('portal', false));
    const start = () => document.querySelector<HTMLElement>('button')!;
    expect(await unringed(host, keyboard(() => [start(), first, portal]))).toEqual(['<button> "portal"']);
  });
});

describe('unringed at its cap', () => {
  it('throws when Tab finds a stop past max, and not when the walk ends at it', async () => {
    const stops = [button('a', true), button('b', true), button('c', true)];
    host.append(...stops);
    const order = () => [document.querySelector('button') as HTMLElement, ...stops];
    await expect(unringed(host, keyboard(order), 2)).rejects.toThrow('more than 2 stops');
    expect(await unringed(host, keyboard(order), 3)).toEqual([]);
  });
});

describe('finishing', () => {
  const animation = (playState: AnimationPlayState, timeline: AnimationTimeline | null = document.timeline, playbackRate = 1) =>
    ({
      playState,
      playbackRate,
      timeline,
      effect: { getComputedTiming: () => ({ endTime: 100 }) },
      finished: new Promise(() => {}),
    }) as unknown as Animation;

  const settles = (animations: Animation[]) =>
    Promise.race([
      finishing(animations).then(() => true),
      new Promise((resolve) => setTimeout(resolve, 50, false)),
    ]);

  it('does not wait on an animation that is paused, idle or on a timeline other than the document', async () => {
    expect(await settles([animation('paused'), animation('idle'), animation('running', {} as AnimationTimeline)])).toBe(true);
  });

  it('does not wait on a running one whose playback rate is zero', async () => {
    expect(await settles([animation('running', document.timeline, 0)])).toBe(true);
  });

  it('waits on a running one', async () => {
    expect(await settles([animation('running')])).toBe(false);
  });
});
