import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CssVarReport } from '../protocol/messages';
import { createOverrides } from './cssVars';
import { watchCssVars } from './cssVarsWatch';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.head.innerHTML = '';
});

describe('watchCssVars', () => {
  it('re-resolves a var defined through the one an override changes', () => {
    const sheet = document.createElement('style');
    sheet.textContent = '.a { color: var(--fg-t-accent); } .b { color: var(--fg-t-focus); }';
    document.head.append(sheet);
    // jsdom leaves `var()` unsubstituted in a custom property's computed value, so the cascade is stood in for here.
    let accent = '#36f';
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      const get = style.getPropertyValue.bind(style);
      style.getPropertyValue = (name: string) =>
        name === '--fg-t-accent' || name === '--fg-t-focus' ? accent : get(name);
      return style;
    });
    const overrides = createOverrides(document);
    const reports: CssVarReport[][] = [];
    const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: document.body });
    watch.scan();
    overrides.set('--fg-t-accent', 'red');
    accent = 'red';
    watch.revise(['--fg-t-accent']);
    expect(reports.at(-1)).toEqual([
      { name: '--fg-t-accent', value: 'red', overridden: true, used: false },
      { name: '--fg-t-focus', value: 'red', overridden: false, used: false },
    ]);
    watch.dispose();
    overrides.dispose();
  });

  it('reports again once a viewport resize changes a value through a media query', () => {
    vi.useFakeTimers();
    const sheet = document.createElement('style');
    sheet.textContent = '.a { color: var(--fg-t-gap); }';
    document.head.append(sheet);
    // jsdom evaluates no media query, so the breakpoint's effect is stood in for here.
    let gap = '4px';
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      const get = style.getPropertyValue.bind(style);
      style.getPropertyValue = (name: string) => (name === '--fg-t-gap' ? gap : get(name));
      return style;
    });
    const overrides = createOverrides(document);
    const reports: CssVarReport[][] = [];
    const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: document.body });
    watch.scan();
    gap = '8px';
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(200);
    expect(reports.at(-1)).toEqual([{ name: '--fg-t-gap', value: '8px', overridden: false, used: false }]);
    watch.dispose();
    overrides.dispose();
  });

  it('re-resolves a listed token an override changes though no stylesheet references it', () => {
    let quiet = '';
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      const get = style.getPropertyValue.bind(style);
      style.getPropertyValue = (name: string) => (name === '--fg-t-quiet' ? quiet : get(name));
      return style;
    });
    const overrides = createOverrides(document);
    const reports: CssVarReport[][] = [];
    const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: document.body, tokens: ['--fg-t-quiet'] });
    watch.scan();
    expect(reports.at(-1)?.some((v) => v.name === '--fg-t-quiet')).toBe(false);
    overrides.set('--fg-t-quiet', '7px');
    quiet = '7px';
    watch.revise(['--fg-t-quiet']);
    expect(reports.at(-1)).toContainEqual({ name: '--fg-t-quiet', value: '7px', overridden: true, used: false, unreferenced: true });
    watch.dispose();
    overrides.dispose();
  });

  it('rescans an in-document trial when a stylesheet in the head is replaced in place, as regenerated tokens are', () => {
    vi.useFakeTimers();
    const sheet = document.createElement('style');
    sheet.textContent = ':root { --fg-t-saved: 1px; }';
    document.head.append(sheet);
    const host = document.createElement('div');
    document.body.append(host);
    const overrides = createOverrides(document, '.fg-t-host');
    const reports: CssVarReport[][] = [];
    const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: host, tokens: ['--fg-t-saved'] });
    watch.scan();
    expect(reports.at(-1)).toContainEqual(expect.objectContaining({ name: '--fg-t-saved', value: '1px' }));
    sheet.textContent = ':root { --fg-t-saved: 2px; }';
    return Promise.resolve().then(() => {
      vi.advanceTimersByTime(200);
      expect(reports.at(-1)).toContainEqual(expect.objectContaining({ name: '--fg-t-saved', value: '2px' }));
      watch.dispose();
      overrides.dispose();
      host.remove();
    });
  });
});

it('discovers an added open shadow root and watches its stylesheet', async () => {
  vi.useFakeTimers();
  const story = document.createElement('div');
  story.style.setProperty('--fg-t-base', 'red');
  document.body.append(story);
  const overrides = createOverrides(document);
  const reports: CssVarReport[][] = [];
  const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: story, root: story });
  try {
    watch.scan();
    const component = document.createElement('div');
    const shadow = component.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<style>:host { --fg-t-accent: var(--fg-t-base); } span { color: var(--fg-t-accent); }</style><span></span>';
    story.append(component);
    await Promise.resolve();
    vi.advanceTimersByTime(100);
    expect(reports.at(-1)).toEqual([
      { name: '--fg-t-accent', value: 'red', overridden: false, used: true },
      { name: '--fg-t-base', value: 'red', overridden: false, used: true },
    ]);
    shadow.querySelector('style')!.textContent = 'span { color: var(--fg-t-shadow); }';
    shadow.querySelector('span')!.style.setProperty('--fg-t-shadow', 'blue');
    await Promise.resolve();
    vi.advanceTimersByTime(100);
    expect(reports.at(-1)).toEqual([{ name: '--fg-t-shadow', value: 'blue', overridden: false, used: true }]);
  } finally {
    watch.dispose();
    overrides.dispose();
    story.remove();
  }
});

it('reads a scoped token from the same element before and after an override', () => {
  const style = document.createElement('style');
  style.textContent = ':root { --fg-t-ink: red; --fg-t-quiet: 1px; } .theme { --fg-t-ink: blue; --fg-t-quiet: 2px; color: var(--fg-t-ink); }';
  document.head.append(style);
  const theme = document.createElement('div');
  theme.className = 'theme';
  document.body.append(theme);
  const overrides = createOverrides(document, '.theme');
  const reports: CssVarReport[][] = [];
  const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: document.body, tokens: ['--fg-t-quiet'] });
  try {
    watch.scan();
    expect(reports.at(-1)).toContainEqual({ name: '--fg-t-ink', value: 'blue', overridden: false, used: true });
    expect(reports.at(-1)).toContainEqual({ name: '--fg-t-quiet', value: '2px', overridden: false, used: false, unreferenced: true });
    overrides.set('--fg-t-ink', 'green');
    watch.revise(['--fg-t-ink']);
    expect(reports.at(-1)).toContainEqual({ name: '--fg-t-ink', value: 'green', overridden: true, used: true });
  } finally {
    watch.dispose();
    overrides.dispose();
    theme.remove();
  }
});

it('refreshes while mutations continue arriving inside the settle window', async () => {
  vi.useFakeTimers();
  const story = document.createElement('div');
  story.style.setProperty('--fg-t-gap', '1px');
  document.body.append(story);
  const overrides = createOverrides(document);
  const reports: CssVarReport[][] = [];
  const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: story, root: story, tokens: ['--fg-t-gap'] });
  try {
    watch.scan();
    for (let step = 2; step <= 7; step++) {
      story.style.setProperty('--fg-t-gap', `${step}px`);
      await Promise.resolve();
      vi.advanceTimersByTime(20);
    }
    expect(reports.at(-1)).toContainEqual(expect.objectContaining({ name: '--fg-t-gap', value: '6px' }));
  } finally {
    watch.dispose();
    overrides.dispose();
    story.remove();
  }
});

it('refreshes when an existing stylesheet changes its media attribute', async () => {
  vi.useFakeTimers();
  const sheet = document.createElement('style');
  sheet.textContent = ':root { --fg-t-gap: 4px; }';
  sheet.media = 'not all';
  document.head.append(sheet);
  // jsdom does not apply media conditions when computing the cascade.
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
    const style = computed(element);
    const get = style.getPropertyValue.bind(style);
    style.getPropertyValue = (name) => (name === '--fg-t-gap' && sheet.media === 'not all' ? '' : get(name));
    return style;
  });
  const overrides = createOverrides(document);
  const reports: CssVarReport[][] = [];
  const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: document.body, tokens: ['--fg-t-gap'] });
  try {
    watch.scan();
    expect(reports.at(-1)).toEqual([]);
    sheet.media = 'all';
    await Promise.resolve();
    vi.advanceTimersByTime(100);
    expect(reports.at(-1)).toContainEqual(expect.objectContaining({ name: '--fg-t-gap', value: '4px' }));
  } finally {
    watch.dispose();
    overrides.dispose();
  }
});

it('refreshes when a stylesheet media query changes and removes the listener on disposal', () => {
  vi.useFakeTimers();
  const sheet = document.createElement('style');
  sheet.textContent = '@media (prefers-reduced-motion: reduce) { :root { --fg-t-motion: 0s; } }';
  document.head.append(sheet);
  const query = new EventTarget();
  const matchMedia = vi.fn().mockReturnValue(query);
  vi.stubGlobal('matchMedia', matchMedia);
  const remove = vi.spyOn(query, 'removeEventListener');
  let reduce = false;
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
    const style = computed(element);
    const get = style.getPropertyValue.bind(style);
    style.getPropertyValue = (name) => (name === '--fg-t-motion' ? (reduce ? '0s' : '1s') : get(name));
    return style;
  });
  const overrides = createOverrides(document);
  const reports: CssVarReport[][] = [];
  const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: document.body, tokens: ['--fg-t-motion'] });
  try {
    watch.scan();
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    reduce = true;
    query.dispatchEvent(new Event('change'));
    vi.advanceTimersByTime(100);
    expect(reports.at(-1)).toContainEqual(expect.objectContaining({ name: '--fg-t-motion', value: '0s' }));
  } finally {
    watch.dispose();
    overrides.dispose();
    vi.unstubAllGlobals();
  }
  expect(remove).toHaveBeenCalledWith('change', expect.any(Function));
});

it('discovers a reference from an override on an unlisted name and drops it when replaced', () => {
  const overrides = createOverrides(document);
  const reports: CssVarReport[][] = [];
  const watch = watchCssVars(document, overrides, (vars) => reports.push(vars), { under: document.body });
  try {
    watch.scan();
    overrides.set('--fg-t-alias', 'var(--fg-t-accent)');
    watch.revise(['--fg-t-alias']);
    expect(reports.at(-1)).toContainEqual(expect.objectContaining({ name: '--fg-t-accent' }));
    overrides.set('--fg-t-alias', 'red');
    watch.revise(['--fg-t-alias']);
    expect(reports.at(-1)).toEqual([]);
  } finally {
    watch.dispose();
    overrides.dispose();
  }
});
