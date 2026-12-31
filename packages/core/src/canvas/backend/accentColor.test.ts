import { stubColorScheme } from '@weasel-js/react/testing/stubMatchMedia';
import { describe, it, expect, vi } from 'vitest';
import { chromeColorOf, watchThemeOf } from './accentColor';

describe('chromeColorOf', () => {
  it('reads a custom property off the element, where a theme or a consumer sets it', () => {
    const el = document.createElement('div');
    el.style.setProperty('--wzl-entered-group', '#123456');
    document.body.append(el);
    expect(chromeColorOf(el, '--wzl-entered-group', '#000000')).toBe('#123456');
    el.remove();
  });

  it('answers the fallback where the property is unset or there is no element', () => {
    const el = document.createElement('div');
    document.body.append(el);
    expect(chromeColorOf(el, '--wzl-entered-group', '#000000')).toBe('#000000');
    expect(chromeColorOf(null, '--wzl-entered-group', '#000000')).toBe('#000000');
    el.remove();
  });
});

describe('watchThemeOf', () => {
  it('hears a theme or mode attribute change on the element or any element above it, until stopped', async () => {
    const outer = document.createElement('div');
    const el = document.createElement('div');
    outer.append(el);
    document.body.append(outer);
    const fn = vi.fn();
    const stop = watchThemeOf(() => el, fn);
    outer.setAttribute('data-wzl-mode', 'dark');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    el.setAttribute('aria-busy', 'true');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    outer.setAttribute('data-wzl-mode', 'light');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    outer.remove();
  });

  it('hears the system color scheme flip, until stopped', () => {
    const flip = stubColorScheme('dark');
    const fn = vi.fn();
    const stop = watchThemeOf(() => null, fn);
    flip('light');
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    expect(flip.listeners.size).toBe(0);
    vi.unstubAllGlobals();
  });

  it('hears a custom property set inline above the element, and not an inline style that sets none', async () => {
    const outer = document.createElement('div');
    const el = document.createElement('div');
    outer.append(el);
    document.body.append(outer);
    const fn = vi.fn();
    const stop = watchThemeOf(() => el, fn);
    outer.style.setProperty('--wzl-accent', '#ff0000');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    outer.style.transform = 'translate(4px, 0px)';
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    outer.style.setProperty('--wzl-accent', '#00ff00');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(2);
    stop();
    outer.remove();
  });

  it('hears a stylesheet in the head added, rewritten or removed', async () => {
    const fn = vi.fn();
    const stop = watchThemeOf(() => null, fn);
    const sheet = document.createElement('style');
    document.head.append(sheet);
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    sheet.textContent = ':root { --wzl-accent: #f00; }';
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(2);
    document.head.append(document.createElement('meta'));
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(2);
    sheet.media = 'print';
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(3);
    sheet.remove();
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(4);
    stop();
    document.head.querySelectorAll('meta').forEach((m) => m.remove());
  });

  it('hears a theme change above a shadow root the element sits in', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const el = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(el);
    const fn = vi.fn();
    const stop = watchThemeOf(() => el, fn);
    host.setAttribute('data-wzl-mode', 'dark');
    document.documentElement.setAttribute('data-wzl-theme', 'x');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    document.documentElement.removeAttribute('data-wzl-theme');
    host.remove();
  });

  it('watches the element once it mounts, when it had none yet', async () => {
    const ref: { current: Element | null } = { current: null };
    const fn = vi.fn();
    const stop = watchThemeOf(() => ref.current, fn);
    const outer = document.createElement('div');
    const el = document.createElement('div');
    outer.append(el);
    document.body.append(outer);
    ref.current = el;
    outer.setAttribute('data-wzl-mode', 'dark');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    outer.setAttribute('data-wzl-mode', 'light');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(2);
    const aside = document.createElement('div');
    document.body.append(aside);
    aside.setAttribute('data-wzl-mode', 'dark');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(2);
    stop();
    outer.remove();
    aside.remove();
  });

  it('hears a theme attribute of any name on an element above, not only a data-wzl- one', async () => {
    const outer = document.createElement('div');
    const el = document.createElement('div');
    outer.append(el);
    document.body.append(outer);
    const fn = vi.fn();
    const stop = watchThemeOf(() => el, fn);
    outer.setAttribute('data-theme', 'dark');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    el.setAttribute('width', '300');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    outer.remove();
  });

  it('hears an inline color-scheme change, which light-dark() tokens follow', async () => {
    const outer = document.createElement('div');
    const el = document.createElement('div');
    outer.append(el);
    document.body.append(outer);
    const fn = vi.fn();
    const stop = watchThemeOf(() => el, fn);
    outer.style.colorScheme = 'dark';
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    outer.remove();
  });

  it('does not hear the surface size the canvas writes inline as it resizes', async () => {
    const el = document.createElement('div');
    document.body.append(el);
    const fn = vi.fn();
    const stop = watchThemeOf(() => el, fn);
    el.style.setProperty('--wzl-surface-width', '100px');
    el.style.setProperty('--wzl-surface-height', '80px');
    await Promise.resolve();
    expect(fn).not.toHaveBeenCalled();
    stop();
    el.remove();
  });

  it('follows the element when it is replaced by one under other ancestors', async () => {
    const first = document.createElement('div');
    const el = document.createElement('div');
    first.append(el);
    document.body.append(first);
    const ref: { current: Element | null } = { current: el };
    const fn = vi.fn();
    const stop = watchThemeOf(() => ref.current, fn);
    const second = document.createElement('div');
    const next = document.createElement('div');
    second.append(next);
    document.body.append(second);
    el.remove();
    ref.current = next;
    await Promise.resolve();
    const heard = fn.mock.calls.length;
    second.setAttribute('data-wzl-mode', 'dark');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(heard + 1);
    first.setAttribute('data-wzl-mode', 'dark');
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(heard + 1);
    stop();
    first.remove();
    second.remove();
  });

  it('hears a stylesheet rewritten inside a shadow root the element sits in', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const sheet = document.createElement('style');
    const el = document.createElement('div');
    root.append(sheet, el);
    const fn = vi.fn();
    const stop = watchThemeOf(() => el, fn);
    sheet.textContent = ':host { --wzl-accent: #f00; }';
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    host.remove();
  });
});

it.each(['ancestor', 'stylesheet'] as const)('watches a foreign-document %s', async (change) => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument!;
  const wrapper = doc.createElement('div');
  const canvas = doc.createElement('canvas');
  const sheet = doc.createElement('style');
  wrapper.append(canvas);
  doc.body.append(wrapper);
  doc.head.append(sheet);
  const changed = vi.fn();
  const stop = watchThemeOf(() => canvas, changed);
  try {
    if (change === 'ancestor') wrapper.className = 'dark';
    else sheet.textContent = '.dark { --wzl-accent: red }';
    await Promise.resolve();
    expect(changed).toHaveBeenCalledTimes(1);
  } finally {
    stop();
    frame.remove();
  }
});

it('attaches to a popout that opens after the theme watch begins', async () => {
  let canvas: HTMLCanvasElement | undefined;
  const changed = vi.fn();
  const stop = watchThemeOf(() => canvas, changed);
  const frame = document.createElement('iframe');
  try {
    document.body.append(frame);
    const doc = frame.contentDocument!;
    canvas = doc.createElement('canvas');
    doc.body.append(canvas);
    await Promise.resolve();
    expect(changed).toHaveBeenCalledTimes(1);
    doc.body.className = 'dark';
    await Promise.resolve();
    expect(changed).toHaveBeenCalledTimes(2);
  } finally {
    stop();
    frame.remove();
  }
});
