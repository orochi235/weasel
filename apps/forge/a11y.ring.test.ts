import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Browser, finishing, unringed } from './a11y.ring';

/** Tab moves through `order`, as the page's tab order would, then leaves the document. */
const keyboard = (order: () => HTMLElement[]): Browser => ({
  page: { screenshot: async () => 'the same pixels focused or not' },
  userEvent: {
    keyboard: async () => {
      const stops = order();
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const next = stops[at + 1];
      if (next) next.focus();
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

  it('carries on past a stop outside the host to the host stops after it', async () => {
    const first = button('first', true);
    const last = button('last', false);
    host.append(first, last);
    const portal = document.body.appendChild(button('portal', true));
    const start = () => document.querySelector<HTMLElement>('button')!;
    expect(await unringed(host, keyboard(() => [start(), first, portal, last]))).toEqual(['<button> "last"']);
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
