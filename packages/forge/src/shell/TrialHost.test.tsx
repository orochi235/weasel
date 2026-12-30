import { TrialIdContext } from '@weasel-js/labkit';
import { act, render, waitFor } from '@testing-library/react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runAxe } from '../frame/a11y';
import type { FrameSetup } from '../frame/FrameController';
import type { A11yReport, StoryGlobals } from '../protocol/messages';
import { StoryGlobalsContext } from './StoryGlobalsContext';
import { createTrialFrames, TrialFramesContext } from './trialFrames';
import { TrialHost } from './TrialHost';

const persisted = vi.hoisted(() => ({ value: {} as Record<string, string> }));
vi.mock('./cssVars/useCssOverrides', () => ({ useCssOverrides: () => persisted.value }));

afterEach(() => {
  persisted.value = {};
  for (const el of Array.from(document.head.querySelectorAll('[data-fg-globals], [data-fg-overrides]'))) el.remove();
});

const seen = (globals: StoryGlobals) => <p data-testid="globals">{JSON.stringify(globals)}</p>;

describe('TrialHost', () => {
  it('is a themed box: applies the globals to itself with a scope naming only it, and again when they change', () => {
    const applyGlobals = vi.fn();
    const setup: FrameSetup = { applyGlobals };
    const { container, rerender } = render(
      <StoryGlobalsContext.Provider value={{ mode: 'light' }}>
        <TrialHost layout="padded" setup={setup} config={{}}>
          {seen}
        </TrialHost>
      </StoryGlobalsContext.Provider>,
    );
    const host = container.querySelector<HTMLElement>('.fg-story')!;
    expect(host.dataset.fgLayout).toBe('padded');
    const id = host.dataset.fgHost!;
    expect(applyGlobals).toHaveBeenCalledTimes(1);
    const [globals, target] = applyGlobals.mock.calls[0]!;
    expect(globals).toEqual({ mode: 'light' });
    expect(target.root).toBe(host);
    expect(target.scope).toBe(`[data-fg-host="${id}"]`);
    expect(document.querySelectorAll(target.scope)).toHaveLength(1);
    expect(container.querySelector('[data-testid="globals"]')?.textContent).toBe('{"mode":"light"}');

    rerender(
      <StoryGlobalsContext.Provider value={{ mode: 'dark' }}>
        <TrialHost layout="padded" setup={setup} config={{}}>
          {seen}
        </TrialHost>
      </StoryGlobalsContext.Provider>,
    );
    expect(applyGlobals).toHaveBeenCalledTimes(2);
    expect(applyGlobals.mock.calls[1]![0]).toEqual({ mode: 'dark' });
  });

  it("lets the trial's pins override the lab's globals", () => {
    const { container } = render(
      <StoryGlobalsContext.Provider value={{ mode: 'light', density: 'compact' }}>
        <TrialHost layout="padded" setup={{}} config={{ label: 'x', $globals: { mode: 'dark', density: 'lab' } }}>
          {seen}
        </TrialHost>
      </StoryGlobalsContext.Provider>,
    );
    expect(container.querySelector('[data-testid="globals"]')?.textContent).toBe('{"mode":"dark","density":"compact"}');
  });

  it("writes a setup's rule under its scope in one style element it removes on unmount", () => {
    const setup: FrameSetup = { applyGlobals: (_globals, { scope, style }) => style(`${scope} { color: red; }`) };
    const { container, unmount } = render(
      <TrialHost layout="padded" setup={setup} config={{}}>
        {seen}
      </TrialHost>,
    );
    const id = container.querySelector<HTMLElement>('.fg-story')!.dataset.fgHost!;
    const style = document.head.querySelector('style[data-fg-globals]');
    expect(style?.textContent).toBe(`[data-fg-host="${id}"] { color: red; }`);
    unmount();
    expect(document.head.querySelector('style[data-fg-globals]')).toBeNull();
  });

  it('connects itself to the trial registry: audits answer directly', async () => {
    const frames = createTrialFrames();
    render(
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t1">
          <TrialHost layout="padded" setup={{ cssVarsScope: ':root' }} config={{}}>
            {() => <button type="button">Hi</button>}
          </TrialHost>
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>,
    );
    const frame = frames.get('t1');
    expect(frame.send).not.toBeNull();
    expect(frame.audit).not.toBeNull();
  }, 20_000);

  it('follows the trial’s overrides as they change, reporting its vars again for each', async () => {
    const frames = createTrialFrames();
    const tree = () => (
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t1">
          <TrialHost layout="padded" setup={{}} config={{}}>
            {() => <p style={{ color: 'var(--fg-t-host)' }}>Hi</p>}
          </TrialHost>
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>
    );
    const { rerender } = render(tree());
    const reported = () => frames.get('t1').vars.find((v) => v.name === '--fg-t-host');
    await waitFor(() => expect(reported()?.overridden).toBe(false));
    const rule = () => document.head.querySelector('style[data-fg-overrides]')?.textContent ?? '';

    persisted.value = { '--fg-t-host': 'blue' };
    act(() => rerender(tree()));
    expect(rule()).toContain('[data-fg-host="t1"]');
    expect(rule()).toContain('--fg-t-host: blue;');
    expect(reported()?.overridden).toBe(true);

    persisted.value = {};
    act(() => rerender(tree()));
    expect(rule()).toBe('');
    expect(reported()?.overridden).toBe(false);
  }, 20_000);

  it('keeps the overrides in force after the setup replaces its cssVarsScope, and follows them there', () => {
    const frames = createTrialFrames();
    const at = (cssVarsScope: string) => (
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t1">
          <TrialHost layout="padded" setup={{ cssVarsScope }} config={{}}>
            {() => <p>Hi</p>}
          </TrialHost>
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>
    );
    persisted.value = { '--fg-t-kept': 'red' };
    const { rerender } = render(at(':root'));
    rerender(at('.story'));
    persisted.value = { ...persisted.value, '--fg-t-host': 'blue' };
    rerender(at('.story'));
    const rules = Array.from(document.head.querySelectorAll('style[data-fg-overrides]'), (el) => el.textContent ?? '');
    expect(rules).toHaveLength(1);
    expect(rules[0]).toContain(':is(.story)');
    expect(rules[0]).toContain('--fg-t-kept: red;');
    expect(rules[0]).toContain('--fg-t-host: blue;');
  });

  it('reports CSS variables when only the override scope changes', async () => {
    const frames = createTrialFrames();
    const content = <p className="story" style={{ color: 'var(--fg-t-scope)' }}>Hi</p>;
    const tree = (cssVarsScope: string) => (
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t1">
          <TrialHost layout="padded" setup={{ cssVarsScope }} config={{}}>
            {() => content}
          </TrialHost>
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>
    );
    const { rerender } = render(tree(':root'));
    const reported = () => frames.get('t1').vars.map((v) => v.name);
    await waitFor(() => expect(reported()).toContain('--fg-t-scope'));
    rerender(tree('.story'));
    await Promise.resolve();
    expect(reported()).toContain('--fg-t-scope');
  });

  it('audits with the page-level rules off, since the story is one box on a page of many', async () => {
    const frames = createTrialFrames();
    const { container } = render(
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t2">
          <TrialHost layout="padded" setup={{}} config={{}}>
            {() => <p>Outside any landmark</p>}
          </TrialHost>
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>,
    );
    const outcome = await frames.get('t2').audit!();
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    // A proxy: jsdom gives axe's page rules nothing to flag, so this counts the rules that ran.
    const rulesRun = (r: A11yReport) => r.violations.length + r.incomplete.length + r.passes + r.inapplicable;
    const asPage = await runAxe(container.querySelector('.fg-story')!, { page: true });
    expect(rulesRun(outcome.report)).toBeLessThan(rulesRun(asPage));
    await waitFor(() => expect(frames.get('t2').a11y).toEqual(outcome));
  }, 20_000);

  it('keeps an audit still running when the trial swaps stories off the next story’s frame', async () => {
    let settle!: () => void;
    const ready = new Promise<void>((resolve) => { settle = resolve; });
    Object.defineProperty(document, 'fonts', { configurable: true, value: Object.assign(new EventTarget(), { ready }) });
    const frames = createTrialFrames();
    const hosted = (story: string) => (
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t6">
          <TrialHost key={story} layout="padded" setup={{}} config={{}}>
            {() => <p>{story}</p>}
          </TrialHost>
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>
    );
    try {
      const { rerender } = render(hosted('A'));
      const audited = frames.get('t6').audit!();
      rerender(hosted('B'));
      settle();
      await audited;
      await new Promise((r) => setTimeout(r, 0));
      expect(frames.get('t6').audit).not.toBeNull();
      expect(frames.get('t6').a11y).toBeNull();
    } finally {
      delete (document as { fonts?: unknown }).fonts;
    }
  }, 20_000);

  it('waits for its first render before auditing, so an audit asked for on connect sees the story', async () => {
    let settle!: () => void;
    const ready = new Promise<void>((resolve) => { settle = resolve; });
    Object.defineProperty(document, 'fonts', { configurable: true, value: Object.assign(new EventTarget(), { ready }) });
    let report!: (isIntersecting: boolean) => void;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          report = (isIntersecting) => callback([{ isIntersecting, rootBounds: null }]);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const frames = createTrialFrames();
    try {
      render(
        <TrialFramesContext.Provider value={frames}>
          <TrialIdContext.Provider value="t3">
            <TrialHost layout="padded" setup={{}} config={{}}>
              {() => <button type="button">Hi</button>}
            </TrialHost>
          </TrialIdContext.Provider>
        </TrialFramesContext.Provider>,
      );
      act(() => report(false));
      let done = false;
      const audited = frames.get('t3').audit!().then((outcome) => { done = true; return outcome; });
      await new Promise((r) => setTimeout(r, 50));
      expect(done).toBe(false);
      act(() => report(true));
      settle();
      const outcome = await audited;
      expect(outcome.ok && outcome.report.passes).toBeGreaterThan(0);
      expect(outcome.ok && outcome.report.violations.some((v) => v.id === 'button-name')).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      delete (document as { fonts?: unknown }).fonts;
    }
  }, 20_000);

  it('audits a pending host only once it is revealed, and never lifts its inert itself', async () => {
    let settle!: () => void;
    const ready = new Promise<void>((resolve) => { settle = resolve; });
    Object.defineProperty(document, 'fonts', { configurable: true, value: Object.assign(new EventTarget(), { ready }) });
    const frames = createTrialFrames();
    try {
      const { container } = render(
        <TrialFramesContext.Provider value={frames}>
          <TrialIdContext.Provider value="t7">
            <TrialHost layout="padded" setup={{}} config={{}}>
              {() => <button type="button">Hi</button>}
            </TrialHost>
          </TrialIdContext.Provider>
        </TrialFramesContext.Provider>,
      );
      const host = container.querySelector('.fg-story')!;
      // At the moment axe starts, the host must already be revealed.
      const seenAtAudit: { pending: boolean; inert: boolean }[] = [];
      const observer = new MutationObserver(() => {
        if (host.hasAttribute('inert') === false && host.hasAttribute('data-pending')) seenAtAudit.push({ pending: true, inert: false });
      });
      observer.observe(host, { attributes: true });
      let done = false;
      const audited = frames.get('t7').audit!().then((outcome) => { done = true; return outcome; });
      await new Promise((r) => setTimeout(r, 50));
      expect(done).toBe(false);
      expect(host.hasAttribute('data-pending')).toBe(true);
      expect(host.hasAttribute('inert')).toBe(true);
      settle();
      const outcome = await audited;
      observer.disconnect();
      expect(seenAtAudit).toEqual([]);
      expect(host.hasAttribute('data-pending')).toBe(false);
      expect(host.hasAttribute('inert')).toBe(false);
      expect(outcome.ok && outcome.report.passes).toBeGreaterThan(0);
    } finally {
      delete (document as { fonts?: unknown }).fonts;
    }
  }, 20_000);

  it('answers that the story went away when the host unmounts while an audit waits for its reveal', async () => {
    const ready = new Promise<void>(() => {});
    Object.defineProperty(document, 'fonts', { configurable: true, value: Object.assign(new EventTarget(), { ready }) });
    const frames = createTrialFrames();
    try {
      const { unmount } = render(
        <TrialFramesContext.Provider value={frames}>
          <TrialIdContext.Provider value="t8">
            <TrialHost layout="padded" setup={{}} config={{}}>
              {() => <span>x</span>}
            </TrialHost>
          </TrialIdContext.Provider>
        </TrialFramesContext.Provider>,
      );
      const audited = frames.get('t8').audit!();
      await new Promise((r) => setTimeout(r, 20));
      unmount();
      expect(await audited).toEqual({ ok: false, message: 'The story went away' });
    } finally {
      delete (document as { fonts?: unknown }).fonts;
    }
  });

  it('holds its story shown for an audit asked for while it is out of view, rendered before or not', async () => {
    let report!: (isIntersecting: boolean) => void;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          report = (isIntersecting) => callback([{ isIntersecting, rootBounds: null }]);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const frames = createTrialFrames();
    const host = (id: string) => (
      <TrialIdContext.Provider value={id}>
        <TrialHost layout="padded" setup={{}} config={{}}>
          {() => <img src="x.png" />}
        </TrialHost>
      </TrialIdContext.Provider>
    );
    const flagsImage = (outcome: Awaited<ReturnType<NonNullable<ReturnType<typeof frames.get>['audit']>>>) =>
      outcome.ok && outcome.report.violations.some((v) => v.id === 'image-alt');
    try {
      const { container } = render(<TrialFramesContext.Provider value={frames}>{host('t4')}</TrialFramesContext.Provider>);
      await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
      act(() => report(false));
      expect(container.querySelector('img')).toBeNull();
      expect(flagsImage(await frames.get('t4').audit!())).toBe(true);
      await waitFor(() => expect(container.querySelector('img')).toBeNull());

      const never = render(<TrialFramesContext.Provider value={frames}>{host('t5')}</TrialFramesContext.Provider>);
      act(() => report(false));
      expect(never.container.querySelector('img')).toBeNull();
      expect(flagsImage(await frames.get('t5').audit!())).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  }, 20_000);

  it('holds an out-of-view story shown while a finding is highlighted, and lets it go when the highlight clears', async () => {
    let report!: (isIntersecting: boolean) => void;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          report = (isIntersecting) => callback([{ isIntersecting, rootBounds: null }]);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const frames = createTrialFrames();
    const boxes = () => document.querySelectorAll('[data-fg-a11y-highlight]');
    try {
      const { container } = render(
        <TrialFramesContext.Provider value={frames}>
          <TrialIdContext.Provider value="t9">
            <TrialHost layout="padded" setup={{}} config={{}}>
              {() => <img id="lost" src="x.png" />}
            </TrialHost>
          </TrialIdContext.Provider>
        </TrialFramesContext.Provider>,
      );
      act(() => report(false));
      expect(container.querySelector('#lost')).toBeNull();
      const send = frames.get('t9').send!;
      act(() => send({ type: 'a11y.highlight', targets: [['#lost']] }));
      await waitFor(() => expect(boxes()).toHaveLength(1));
      expect(container.querySelector('#lost')).not.toBeNull();

      // Moving to another finding keeps the story mounted throughout.
      act(() => {
        send({ type: 'a11y.highlight', targets: [] });
        send({ type: 'a11y.highlight', targets: [['img']] });
      });
      expect(container.querySelector('#lost')).not.toBeNull();
      await waitFor(() => expect(boxes()).toHaveLength(1));
      expect(container.querySelector('#lost')).not.toBeNull();

      act(() => send({ type: 'a11y.highlight', targets: [] }));
      expect(boxes()).toHaveLength(0);
      await waitFor(() => expect(container.querySelector('#lost')).toBeNull());
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('drops a highlight cleared while its hold was still being taken, and releases that hold', async () => {
    let report!: (isIntersecting: boolean) => void;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          report = (isIntersecting) => callback([{ isIntersecting, rootBounds: null }]);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const frames = createTrialFrames();
    try {
      const { container } = render(
        <TrialFramesContext.Provider value={frames}>
          <TrialIdContext.Provider value="t10">
            <TrialHost layout="padded" setup={{}} config={{}}>
              {() => <img id="gone" src="x.png" />}
            </TrialHost>
          </TrialIdContext.Provider>
        </TrialFramesContext.Provider>,
      );
      act(() => report(false));
      const send = frames.get('t10').send!;
      act(() => {
        send({ type: 'a11y.highlight', targets: [['#gone']] });
        send({ type: 'a11y.highlight', targets: [] });
      });
      await new Promise((r) => setTimeout(r, 20));
      expect(document.querySelectorAll('[data-fg-a11y-highlight]')).toHaveLength(0);
      await waitFor(() => expect(container.querySelector('#gone')).toBeNull());
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reports its CSS variables again when only its globals stylesheet changes, at once or later', async () => {
    const kept: { style?: (css: string) => void } = {};
    const setup: FrameSetup = {
      applyGlobals: (globals, target) => {
        // jsdom keeps no custom property declared in a sheet, so each var is named by a use of it.
        target.style(`${target.scope} { color: var(--fg-t-${String(globals.mode)}); }`);
        kept.style = (css) => target.style(css);
      },
    };
    const frames = createTrialFrames();
    const tree = (mode: string) => (
      <StoryGlobalsContext.Provider value={{ mode }}>
        <TrialFramesContext.Provider value={frames}>
          <TrialIdContext.Provider value="t11">
            <TrialHost layout="padded" setup={setup} config={{}}>
              {() => <span>x</span>}
            </TrialHost>
          </TrialIdContext.Provider>
        </TrialFramesContext.Provider>
      </StoryGlobalsContext.Provider>
    );
    const names = () => frames.get('t11').vars.map((v) => v.name);
    const { rerender } = render(tree('light'));
    await act(async () => {});
    expect(names()).toContain('--fg-t-light');

    rerender(tree('dark'));
    await act(async () => {});
    expect(names()).toContain('--fg-t-dark');
    expect(names()).not.toContain('--fg-t-light');

    // A setup that keeps its target and styles it again with no globals change, as one following the OS scheme does.
    act(() => kept.style!(`[data-fg-host] { color: var(--fg-t-later); }`));
    await act(async () => {});
    expect(names()).toContain('--fg-t-later');
  });

  it('unhides itself once its first commit has rendered', async () => {
    const onRendered = vi.fn();
    const { container } = render(
      <TrialHost layout="padded" setup={{}} config={{}} onRendered={onRendered}>
        {() => <span>x</span>}
      </TrialHost>,
    );
    await waitFor(() => expect(onRendered).toHaveBeenCalledTimes(1));
    expect(container.querySelector('.fg-story')?.hasAttribute('data-pending')).toBe(false);
  });

  it('keeps its controls out of the tab order until it is shown', async () => {
    let settle!: () => void;
    const ready = new Promise<void>((resolve) => { settle = resolve; });
    Object.defineProperty(document, 'fonts', { configurable: true, value: Object.assign(new EventTarget(), { ready }) });
    try {
      const onRendered = vi.fn();
      const { container } = render(
        <TrialHost layout="padded" setup={{}} config={{}} onRendered={onRendered}>
          {() => <button type="button">x</button>}
        </TrialHost>,
      );
      const host = container.querySelector('.fg-story');
      expect(host?.hasAttribute('data-pending')).toBe(true);
      expect(host?.hasAttribute('inert')).toBe(true);
      settle();
      await waitFor(() => expect(onRendered).toHaveBeenCalledTimes(1));
      expect(host?.hasAttribute('inert')).toBe(false);
    } finally {
      delete (document as { fonts?: unknown }).fonts;
    }
  });

  it('still unhides itself when it left view and came back before its fonts settled', async () => {
    let settle!: () => void;
    const ready = new Promise<void>((resolve) => { settle = resolve; });
    Object.defineProperty(document, 'fonts', { configurable: true, value: Object.assign(new EventTarget(), { ready }) });
    let report!: (isIntersecting: boolean) => void;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          report = (isIntersecting) => callback([{ isIntersecting, rootBounds: null }]);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const onRendered = vi.fn();
    try {
      const { container } = render(
        <TrialHost layout="padded" setup={{}} config={{}} onRendered={onRendered}>
          {() => <span>x</span>}
        </TrialHost>,
      );
      act(() => report(false));
      act(() => report(true));
      settle();
      await waitFor(() => expect(onRendered).toHaveBeenCalledTimes(1));
      expect(container.querySelector('.fg-story')?.hasAttribute('data-pending')).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      delete (document as { fonts?: unknown }).fonts;
    }
  });

  it('announces its first render to the committed onRendered, not an abandoned render\'s', async () => {
    // Fonts that settle only once the abandoned render has come and gone.
    let settle!: () => void;
    const ready = new Promise<void>((resolve) => { settle = resolve; });
    Object.defineProperty(document, 'fonts', { configurable: true, value: Object.assign(new EventTarget(), { ready }) });
    const committed = vi.fn();
    const abandoned = vi.fn();
    try {
      renderThenAbandon(committed, abandoned, (onRendered) => (
        <TrialHost layout="padded" setup={{}} config={{}} onRendered={onRendered}>
          {() => <span>x</span>}
        </TrialHost>
      ));
      settle();
      await waitFor(() => expect(committed).toHaveBeenCalledTimes(1));
      expect(abandoned).not.toHaveBeenCalled();
    } finally {
      delete (document as { fonts?: unknown }).fonts;
    }
  });
});

it('retires a globals target on replacement and unmount', () => {
  const targets: Parameters<NonNullable<FrameSetup['applyGlobals']>>[1][] = [];
  const setup: FrameSetup = { applyGlobals: (_globals, target) => { targets.push(target); } };
  const at = (setup: FrameSetup) => <TrialHost layout="padded" setup={setup} config={{}}>{seen}</TrialHost>;
  const { rerender, unmount } = render(at(setup));
  rerender(at({ ...setup }));
  const [old, current] = targets;
  const undo = vi.fn();
  old!.onDispose(undo);
  old!.style('/* obsolete */');
  expect(undo).toHaveBeenCalledOnce();
  expect(document.head.querySelector('style[data-fg-globals]')).toBeNull();
  current!.style('/* current */');
  expect(document.head.querySelector('style[data-fg-globals]')?.textContent).toBe('/* current */');
  unmount();
  current!.style('/* obsolete */');
  expect(document.head.querySelector('style[data-fg-globals]')).toBeNull();
});
