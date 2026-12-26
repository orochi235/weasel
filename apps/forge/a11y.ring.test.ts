import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Browser, finishing, unringed } from './a11y.ring';

const focusOf = HTMLElement.prototype.focus;

/** The outlines on the page that show, as a picture of all of it would hold them. */
const painted = () =>
  [...document.querySelectorAll<HTMLElement>('*')]
    .filter((el) => el.style.outlineStyle === 'solid' && el.style.outlineColor !== 'transparent')
    .map((el) => el.textContent)
    .join();

/** Tab moves through `order`, as the page's tab order would, then leaves the document. */
const keyboard = (order: () => HTMLElement[]): Browser => ({
  page: { screenshot: async () => painted() },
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
    // Once appended, the late stop is among the buttons in document order, after the first.
    expect(await unringed(host, keyboard(start))).toEqual(['<button> "late"']);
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
    // The ring's part is drawn differently focused, so the pictures decide.
    seam.addEventListener('focus', () => { seam.style.outlineStyle = 'solid'; });
    seam.addEventListener('blur', () => { seam.style.outlineStyle = 'none'; });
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

describe('unringed on a stop whose ring cannot be taken on trust', () => {
  const start = () => document.querySelector<HTMLElement>('button')!;
  /** Keeps focus inside `box`, as a modal does. */
  const trap = (box: HTMLElement, back: HTMLElement) =>
    document.addEventListener('focusin', (e) => { if (!box.contains(e.target as Node)) back.focus(); }, { signal: released.signal });
  let released: AbortController;
  beforeEach(() => { released = new AbortController(); });
  afterEach(() => released.abort());

  it('judges a stop in a focus trap against a probe inside the trap', async () => {
    const [bare, ringed] = [button('bare', false), button('ringed', true)];
    host.append(bare, ringed);
    bare.addEventListener('focus', () => trap(host, bare), { once: true });
    expect(await unringed(host, keyboard(() => [start(), bare, ringed]))).toEqual(['<button> "bare"']);
  });

  it('reports a stop that lets focus go nowhere else as not compared', async () => {
    const stop = button('stop', true);
    host.append(stop);
    stop.addEventListener('focus', () => trap(stop, stop), { once: true });
    expect(await unringed(host, keyboard(() => [start(), stop]))).toEqual(['<button> "stop" could not be compared focused and not']);
  });

  it('does not count a trap that takes focus back while the picture is taken', async () => {
    const stop = button('stop', true);
    host.append(stop);
    const browser = keyboard(() => [start(), stop]);
    browser.page.screenshot = async () => {
      stop.focus();
      return painted();
    };
    expect(await unringed(host, browser)).toEqual(['<button> "stop" could not be compared focused and not']);
  });

  it('reports a portaled stop that goes when focus leaves it, and the walk it ended', async () => {
    const [first, last] = [button('first', true), button('last', false)];
    host.append(first, last);
    const item = document.body.appendChild(button('item', true));
    item.addEventListener('blur', () => item.remove());
    expect(await unringed(host, keyboard(() => [start(), first, item, last]))).toEqual([
      '<button> "item" could not be compared focused and not',
      'the walk ended early: <button> "item" did not keep focus, so the stops after it went unchecked',
    ]);
  });

  it('reports a stop whose outline is transparent', async () => {
    const stop = button('clear', true);
    stop.style.outlineColor = 'transparent';
    host.append(stop);
    expect(await unringed(host, keyboard(() => [start(), stop]))).toEqual(['<button> "clear"']);
  });

  it('pictures the parent too when it is the one that draws the ring', async () => {
    const field = document.createElement('div');
    const input = button('input', false);
    field.append(input);
    host.append(field);
    field.getBoundingClientRect = () => new DOMRect(20, 20, 200, 100);
    input.getBoundingClientRect = () => new DOMRect(80, 40, 20, 20);
    field.addEventListener('focusin', () => { field.style.outlineStyle = 'solid'; });
    field.addEventListener('focusout', () => { field.style.outlineStyle = 'none'; });
    const browser = keyboard(() => [start(), input]);
    browser.page.screenshot = async ({ element }) => {
      const { left, width } = (element as HTMLElement).style;
      return Number.parseFloat(left) <= 16 && Number.parseFloat(width) >= 208 ? painted() : 'inside the field';
    };
    expect(await unringed(host, browser)).toEqual([]);
  });
});

describe('unringed on what draws a ring', () => {
  const start = () => document.querySelector<HTMLElement>('button')!;
  let released: AbortController;
  beforeEach(() => { released = new AbortController(); });
  afterEach(() => released.abort());
  /** Draws an outline on `box` while focus is inside it, as `:focus-within` does. */
  const within = (box: HTMLElement) =>
    document.addEventListener('focusin', (e) => { box.style.outlineStyle = box.contains(e.target as Node) ? 'solid' : 'none'; }, { signal: released.signal });

  it('pictures a field wrapper two levels above its input when it draws the ring, far from the input', async () => {
    const field = document.createElement('div');
    const inner = document.createElement('div');
    const input = button('input', false);
    inner.append(input);
    field.append(inner);
    host.append(field);
    field.getBoundingClientRect = () => new DOMRect(20, 20, 200, 100);
    inner.getBoundingClientRect = () => new DOMRect(70, 30, 40, 40);
    input.getBoundingClientRect = () => new DOMRect(80, 40, 20, 20);
    within(field);
    const browser = keyboard(() => [start(), input]);
    browser.page.screenshot = async ({ element }) => {
      const { left, width } = (element as HTMLElement).style;
      return Number.parseFloat(left) <= 16 && Number.parseFloat(width) >= 208 ? painted() : 'inside the field';
    };
    expect(await unringed(host, browser)).toEqual([]);
  });

  it('moves its probe out of a portaled menu that draws the ring while focus is within it', async () => {
    const wrapper = document.body.appendChild(document.createElement('div'));
    const menu = wrapper.appendChild(document.createElement('div'));
    menu.textContent = 'menu';
    const item = menu.appendChild(button('item', false));
    within(menu);
    expect(await unringed(host, keyboard(() => [start(), item]))).toEqual([]);
  });

  it('counts no picture change as a ring where nothing that draws one changed: an animation, or text selected on focus', async () => {
    const moving = button('moving', false);
    host.append(moving);
    let frame = 0;
    const animated = keyboard(() => [start(), moving]);
    animated.page.screenshot = async () => `frame ${++frame}`;
    expect(await unringed(host, animated)).toEqual(['<button> "moving"']);

    host.replaceChildren();
    const selecting = button('selecting', false);
    host.append(selecting);
    const selected = keyboard(() => [start(), selecting]);
    selected.page.screenshot = async () => (document.activeElement === selecting ? 'text selected' : 'plain');
    expect(await unringed(host, selected)).toEqual(['<button> "selecting"']);
  });

  it('reports a ringed stop whose pictures keep changing by themselves as not compared', async () => {
    const stop = button('stop', true);
    host.append(stop);
    let frame = 0;
    const browser = keyboard(() => [start(), stop]);
    browser.page.screenshot = async () => `${painted()} frame ${++frame}`;
    expect(await unringed(host, browser)).toEqual(['<button> "stop" could not be compared focused and not']);
  });

  it('counts a text-free decoration mounted on focus as a ring, and text appearing on focus as none', async () => {
    const badge = button('badge', false);
    const tipped = button('tipped', false);
    host.append(badge, tipped);
    badge.addEventListener('focus', () => badge.append(document.createElementNS('http://www.w3.org/2000/svg', 'path')));
    badge.addEventListener('blur', () => badge.querySelector('path')?.remove());
    tipped.addEventListener('focus', () => { host.appendChild(document.createElement('span')).textContent = 'a tooltip'; });
    tipped.addEventListener('blur', () => host.querySelector('span')?.remove());
    const browser = keyboard(() => [start(), badge, tipped]);
    browser.page.screenshot = async () => `${host.querySelector('path') ? 'ring' : ''} ${host.querySelector('span') ? 'tip' : ''}`;
    expect(await unringed(host, browser)).toEqual(['<button> "tipped"']);
  });
});

describe('unringed and a tooltip the focus brings', () => {
  it('leaves the tooltip out of its pictures, which mounts and moves on a clock of its own', async () => {
    const stop = button('stop', true);
    host.append(stop);
    stop.addEventListener('focus', () => { document.body.appendChild(document.createElement('div')).textContent = 'a tooltip'; });
    stop.addEventListener('blur', () => { [...document.body.children].find((el) => el.textContent === 'a tooltip')?.remove(); });
    let frame = 0;
    const browser = keyboard(() => [document.querySelector<HTMLElement>('button')!, stop]);
    browser.page.screenshot = async () => {
      const tip = [...document.body.children].find((el) => el.textContent === 'a tooltip') as HTMLElement | undefined;
      return `${painted()} ${tip && tip.style.visibility !== 'hidden' ? `tip at ${++frame}` : ''}`;
    };
    expect(await unringed(host, browser)).toEqual([]);
  });
});

describe('unringed where focus starts and how Tab moves it', () => {
  const start = () => document.querySelector<HTMLElement>('button')!;

  it('starts from the stop the story left focus on, before an overlay focusing the start would close', async () => {
    const trigger = button('trigger', true);
    host.append(trigger);
    // forge portals a weasel overlay into the host; this menu closes once focus leaves it.
    const menu = host.appendChild(document.createElement('div'));
    const item = menu.appendChild(button('item', false));
    const released = new AbortController();
    document.addEventListener('focusin', (e) => { if (!menu.contains(e.target as Node)) menu.remove(); }, { signal: released.signal });
    focusOf.call(item);
    try {
      expect(await unringed(host, keyboard(() => [start(), trigger, ...(menu.isConnected ? [item] : [])]))).toEqual(['<button> "item"']);
    } finally {
      released.abort();
    }
  });

  it('presses Tab again on a control that takes the first for itself, and judges the stops after it', async () => {
    const editor = button('editor', true);
    const after = button('after', false);
    host.append(editor, after);
    let held = false;
    const browser = keyboard(() => [start(), editor, after]);
    const tab = browser.userEvent.keyboard;
    browser.userEvent.keyboard = async (text) => {
      // The first Tab on the editor commits its edit and keeps focus.
      if (document.activeElement === editor && !held) {
        held = true;
        return;
      }
      return tab(text);
    };
    expect(await unringed(host, browser)).toEqual(['<button> "after"']);
  });

  it('reports a stop that keeps focus through every Tab, and the stops it left unchecked', async () => {
    const sink = button('sink', true);
    host.append(sink, button('after', false));
    const browser = keyboard(() => [start(), sink]);
    const tab = browser.userEvent.keyboard;
    browser.userEvent.keyboard = async (text) => (document.activeElement === sink ? undefined : tab(text));
    expect(await unringed(host, browser)).toEqual([
      'the walk ended early: <button> "sink" kept focus through 3 presses of Tab, so the stops after it went unchecked',
    ]);
  });

  it('reads Tab keeping the one stop of a modal as the order wrapping, and reports a stop that keeps it beside others', async () => {
    const modal = host.appendChild(document.createElement('div'));
    // A contained modal holds Tab without saying aria-modal; its role is enough.
    modal.setAttribute('role', 'dialog');
    const search = modal.appendChild(button('search', true));
    const browser = keyboard(() => [start(), search]);
    const tab = browser.userEvent.keyboard;
    // The modal keeps Tab inside it: with one stop, Tab lands on that stop again.
    browser.userEvent.keyboard = async (text) => (document.activeElement === search ? undefined : tab(text));
    expect(await unringed(host, browser)).toEqual([]);
    modal.append(button('close', true));
    expect(await unringed(host, browser)).toEqual([
      'the walk ended early: <button> "search" kept focus through 3 presses of Tab, so the stops after it went unchecked',
    ]);
  });

  it('keeps its start marker out of the story layout', async () => {
    const stop = button('stop', true);
    host.append(stop);
    const browser = keyboard(() => [start(), stop]);
    let position = '';
    browser.page.screenshot = async () => {
      position = getComputedStyle(start()).position;
      return painted();
    };
    await unringed(host, browser);
    expect(position).toBe('fixed');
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
