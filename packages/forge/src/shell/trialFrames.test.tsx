import { Lab, useLabContext, type LabContextValue, TrialIdContext } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createA11yHighlighter } from '../frame/a11yHighlight';
import { type Channel, openChannel } from '../protocol/channel';
import type { A11yReport, FromFrame, ToFrame } from '../protocol/messages';
import { describeSchema } from '../protocol/schema';
import type { IndexEntry } from '../story/types';
import { A11yPanel } from './a11y/A11yPanel';
import { createAnswerBook } from './answers';
import { storyInstrument } from './storyInstrument';
import { createTrialFrames, TrialFramesContext, varsReported } from './trialFrames';
import { flush, installResizeObserver, sayHello } from './labHarness';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

/** Hands `set` the lab around it, on each render. */
function CaptureLab({ set }: { set: (lab: LabContextValue) => void }) {
  set(useLabContext());
  return null;
}

const entry: IndexEntry = {
  id: 'test-counter--counter',
  title: 'Test/Counter',
  name: 'Counter',
  exportName: 'Counter',
  file: '/x.stories.tsx',
};
const ready = {
  type: 'ready',
  schema: describeSchema(f.schema({ label: f.string('clicks') })),
  layout: 'centered',
  viewport: null,
} as const;

const report: A11yReport = {
  violations: [
    {
      id: 'image-alt',
      impact: 'critical',
      help: 'Images must have alternate text',
      helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/image-alt',
      description: 'Ensures <img> elements have alternate text',
      nodes: [{ target: ['#no-alt'], html: '<img src="cat.png">' }],
    },
  ],
  incomplete: [],
  passes: 12,
  inapplicable: 7,
};

installResizeObserver();

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanups.splice(0)) fn();
});

describe('createTrialFrames', () => {
  it('reports nothing for a trial with no frame', () => {
    const frames = createTrialFrames();
    expect(frames.get('t1')).toEqual({ send: null, claimHighlight: null, vars: [], audit: null, a11y: null });
  });

  it('keeps the last audit outcome beside the frame, and drops it on disconnect', () => {
    const frames = createTrialFrames();
    const send = vi.fn();
    const audit = vi.fn(async () => ({ ok: true as const, report }));
    const off = frames.connect('t1', { send, audit });
    frames.reportA11y('t1', { ok: true, report });
    expect(frames.get('t1').a11y).toEqual({ ok: true, report });
    expect(frames.get('t1').audit).toBe(audit);
    off();
    expect(frames.get('t1').a11y).toBeNull();
  });

  it('tells an empty vars report from none, until the frame reconnects', () => {
    const frames = createTrialFrames();
    const calls = { send: vi.fn(), audit: vi.fn() };
    frames.connect('t1', calls);
    expect(varsReported(frames.get('t1'))).toBe(false);
    frames.report('t1', []);
    expect(varsReported(frames.get('t1'))).toBe(true);
    frames.connect('t1', { send: vi.fn(), audit: vi.fn() });
    expect(varsReported(frames.get('t1'))).toBe(false);
  });

  it('keeps a newer connection that reuses the old one’s sender when the old one disconnects', () => {
    const frames = createTrialFrames();
    const send = vi.fn();
    const off = frames.connect('t1', { send, audit: vi.fn() });
    const audit = vi.fn();
    frames.connect('t1', { send, audit });
    off();
    expect(frames.get('t1').audit).toBe(audit);
  });

  it('ignores a report for a trial that never connected', () => {
    const frames = createTrialFrames();
    frames.reportA11y('t1', { ok: false, message: 'nope' });
    expect(frames.get('t1').a11y).toBeNull();
  });
});

describe('FrameView audits its frame', () => {
  it('sends a11y.run, resolves the caller, and records the answer against the trial', async () => {
    const frames = createTrialFrames();
    let lab: LabContextValue | null = null;
    const instrument = storyInstrument({
      entry,
      ready,
      answers: createAnswerBook(),
      frameUrl: '/frame.html',
      onReady: () => {},
    });
    const view = renderWithIcons(
      <TrialFramesContext.Provider value={frames}>
        <Lab instruments={[instrument]}>
          <CaptureLab set={(value) => { lab = value; }} />
        </Lab>
      </TrialFramesContext.Provider>,
    );
    cleanups.push(() => view.unmount());

    const iframe = view.container.querySelector('iframe.fg-frame-view') as HTMLIFrameElement;
    const post = vi.spyOn(iframe.contentWindow as Window, 'postMessage').mockImplementation(() => {});
    sayHello(iframe);
    const port = ((post.mock.calls.at(-1) as unknown[])[2] as MessagePort[])[0] as MessagePort;
    const frame: Channel<ToFrame, FromFrame> = openChannel(port);
    cleanups.push(() => frame.close());
    const received: ToFrame[] = [];
    frame.on((msg) => received.push(msg));

    const trialId = (lab as LabContextValue | null)?.trials[0]?.id as string;
    expect(trialId).toBeTruthy();
    await flush();

    const audit = frames.get(trialId).audit;
    expect(audit).toBeTypeOf('function');
    const pending = audit?.();
    await flush();
    // Held until there is a story to ask about.
    expect(received.some((m) => m.type === 'a11y.run')).toBe(false);
    frame.send({ type: 'rendered' });
    await flush();

    const asked = received.find((m) => m.type === 'a11y.run');
    expect(asked).toBeDefined();
    if (asked?.type !== 'a11y.run') throw new Error('no request');
    frame.send({ type: 'a11y', id: asked.id, ok: true, report });
    await flush();

    await expect(pending).resolves.toEqual({ ok: true, report });
    expect(frames.get(trialId).a11y).toEqual({ ok: true, report });

  });

  it('settles an audit held for a render as failed when the frame faults on import, and every audit after', async () => {
    const frames = createTrialFrames();
    let lab: LabContextValue | null = null;
    const instrument = storyInstrument({ entry, ready, answers: createAnswerBook(), frameUrl: '/frame.html', onReady: () => {} });
    const view = renderWithIcons(
      <TrialFramesContext.Provider value={frames}>
        <Lab instruments={[instrument]}>
          <CaptureLab set={(value) => { lab = value; }} />
        </Lab>
      </TrialFramesContext.Provider>,
    );
    cleanups.push(() => view.unmount());
    const iframe = view.container.querySelector('iframe.fg-frame-view') as HTMLIFrameElement;
    const post = vi.spyOn(iframe.contentWindow as Window, 'postMessage').mockImplementation(() => {});
    sayHello(iframe);
    const port = ((post.mock.calls.at(-1) as unknown[])[2] as MessagePort[])[0] as MessagePort;
    const frame: Channel<ToFrame, FromFrame> = openChannel(port);
    cleanups.push(() => frame.close());
    const trialId = (lab as LabContextValue | null)?.trials[0]?.id as string;
    await flush();

    const audit = frames.get(trialId).audit!;
    const held = audit();
    frame.send({ type: 'fault', phase: 'import', message: 'module not found' });
    await flush();
    await expect(held).resolves.toEqual({ ok: false, message: 'module not found' });
    await expect(audit()).resolves.toEqual({ ok: false, message: 'module not found' });
    expect(frames.get(trialId).a11y).toEqual({ ok: false, message: 'module not found' });
  });
});

describe('A11yPanel', () => {
  function panel(frames = createTrialFrames()) {
    const view = renderWithIcons(
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value="t1">
          <A11yPanel />
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>,
    );
    cleanups.push(() => view.unmount());
    return { view, frames };
  }

  it('says so when no frame is connected', () => {
    panel();
    expect(screen.getByText('No frame is connected.')).toBeTruthy();
  });

  it('stays busy until the last audit it started has answered, when a reloaded story starts a second one', async () => {
    const frames = createTrialFrames();
    const answers: (() => void)[] = [];
    const audit = () => () => new Promise<{ ok: true; report: A11yReport }>((resolve) => answers.push(() => resolve({ ok: true, report })));
    frames.connect('t1', { send: vi.fn(), audit: audit() });
    panel(frames);
    await flush();
    act(() => {
      frames.connect('t1', { send: vi.fn(), audit: audit() });
    });
    await flush();
    expect(answers).toHaveLength(2);

    answers[0]!();
    await flush();
    expect(screen.getByRole('button', { name: 'Checking…' })).toHaveAttribute('aria-busy', 'true');
    answers[1]!();
    await flush();
    expect(screen.getByRole('button', { name: 'Re-check' })).toHaveProperty('disabled', false);
  });

  it('announces audit progress and the completed tally in the same status region', async () => {
    const frames = createTrialFrames();
    frames.connect('t1', { send: vi.fn(), audit: async () => {
      frames.reportA11y('t1', { ok: true, report });
      return { ok: true, report };
    } });
    panel(frames);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Running axe…');
    await flush();
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('1 violations');
    fireEvent.click(screen.getByRole('button', { name: 'Re-check' }));
    expect(status).toHaveTextContent('Running axe…');
    await flush();
    expect(status).toHaveTextContent('1 violations');
  });

  it('keeps Re-check focusable and ignores repeat activation during an audit', async () => {
    const frames = createTrialFrames();
    let finish: (() => void) | undefined;
    const audit = vi.fn(() => new Promise<{ ok: true; report: A11yReport }>((resolve) => {
      finish = () => resolve({ ok: true, report });
    }));
    frames.connect('t1', { send: vi.fn(), audit });
    panel(frames);
    finish?.();
    await flush();

    const button = screen.getByRole('button', { name: 'Re-check' });
    button.focus();
    fireEvent.click(button);
    expect(button).toHaveFocus();
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(audit).toHaveBeenCalledTimes(2);
    finish?.();
    await flush();
    expect(button).toHaveFocus();
  });

  it('keeps each trial\'s audit to itself when the trial it reads changes', async () => {
    const frames = createTrialFrames();
    const sendB = vi.fn();
    frames.connect('t1', { send: vi.fn(), audit: () => new Promise(() => {}) });
    frames.reportA11y('t1', { ok: true, report });
    frames.connect('t2', { send: sendB, audit: vi.fn(async () => ({ ok: true as const, report })) });
    frames.reportA11y('t2', { ok: true, report });
    const tree = (id: string) => (
      <TrialFramesContext.Provider value={frames}>
        <TrialIdContext.Provider value={id}>
          <A11yPanel />
        </TrialIdContext.Provider>
      </TrialFramesContext.Provider>
    );
    const view = renderWithIcons(tree('t1'));
    cleanups.push(() => view.unmount());
    await flush();
    fireEvent.mouseOver(screen.getByText('Images must have alternate text'));
    view.rerender(tree('t2'));
    await flush();
    expect(screen.getByRole('button', { name: 'Re-check' })).toHaveProperty('disabled', false);
    expect(sendB.mock.calls.filter(([msg]) => msg.type === 'a11y.highlight' && msg.targets.length > 0)).toEqual([]);
  });

  it('runs once against a connected frame and lists what it found', async () => {
    const frames = createTrialFrames();
    const audit = vi.fn(async () => {
      frames.reportA11y('t1', { ok: true, report });
      return { ok: true as const, report };
    });
    frames.connect('t1', { send: vi.fn(), audit });
    panel(frames);
    await flush();

    expect(audit).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Images must have alternate text')).toBeTruthy();
    expect(screen.getByText('#no-alt')).toBeTruthy();
    expect(screen.getByText(/1 violations/)).toBeTruthy();
  });

  it('outlines the new element when Re-check reports the same target', async () => {
    const root = document.createElement('div');
    root.innerHTML = '<img id="no-alt">';
    document.body.append(root);
    const highlighter = createA11yHighlighter(document, root);
    cleanups.push(() => {
      highlighter.dispose();
      root.remove();
    });
    const frames = createTrialFrames();
    const audit = vi.fn(async () => {
      frames.reportA11y('t1', { ok: true, report: { ...report } });
      return { ok: true as const, report };
    });
    frames.connect('t1', { audit, send: (msg) => {
      if (msg.type === 'a11y.highlight') highlighter.show(msg.targets);
    } });
    panel(frames);
    await flush();
    fireEvent.mouseOver(screen.getByText('Images must have alternate text'));

    const replacement = document.createElement('img');
    replacement.id = 'no-alt';
    vi.spyOn(replacement, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 10, 25, 20));
    root.firstElementChild!.replaceWith(replacement);
    fireEvent.click(screen.getByRole('button', { name: 'Re-check' }));
    await flush();

    expect(audit).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(document.querySelector<HTMLElement>('[data-fg-a11y-highlight]')?.style.left).toBe('30px');
    });
  });

  it('re-checks on demand', async () => {
    const frames = createTrialFrames();
    const audit = vi.fn(async () => ({ ok: true as const, report }));
    frames.connect('t1', { send: vi.fn(), audit });
    panel(frames);
    await flush();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Re-check' }));
    });
    expect(audit).toHaveBeenCalledTimes(2);
  });

  it('highlights a finding\'s elements while it is hovered, and only the one node while that is', async () => {
    const frames = createTrialFrames();
    const send = vi.fn();
    const twoNodes: A11yReport = {
      ...report,
      violations: [{ ...report.violations[0]!, nodes: [...report.violations[0]!.nodes, { target: ['#b'], html: '<img>' }] }],
    };
    frames.connect('t1', { send, audit: vi.fn(async () => ({ ok: true as const, report: twoNodes })) });
    frames.reportA11y('t1', { ok: true, report: twoNodes });
    panel(frames);
    await flush();
    const highlights = () => send.mock.calls.map(([msg]) => msg).filter((msg) => msg.type === 'a11y.highlight');

    fireEvent.mouseOver(screen.getByText('Images must have alternate text'));
    expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#no-alt'], ['#b']] });
    fireEvent.mouseOver(screen.getByText('#b'));
    expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#b']] });
    fireEvent.mouseLeave(screen.getByText('#b').closest('.fg-a11y__finding')!);
    expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [] });
  });

  it('highlights only the one node while the keyboard focuses its target', async () => {
    const frames = createTrialFrames();
    const send = vi.fn();
    const twoNodes: A11yReport = {
      ...report,
      violations: [{ ...report.violations[0]!, nodes: [...report.violations[0]!.nodes, { target: ['#b'], html: '<img>' }] }],
    };
    frames.connect('t1', { send, audit: vi.fn(async () => ({ ok: true as const, report: twoNodes })) });
    frames.reportA11y('t1', { ok: true, report: twoNodes });
    panel(frames);
    await flush();
    const highlights = () => send.mock.calls.map(([msg]) => msg).filter((msg) => msg.type === 'a11y.highlight');

    act(() => screen.getByRole('button', { name: 'Highlight #b' }).focus());
    expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#b']] });
  });

  describe('hover and focus as two sources', () => {
    const twoNodes: A11yReport = {
      ...report,
      violations: [{ ...report.violations[0]!, nodes: [...report.violations[0]!.nodes, { target: ['#b'], html: '<img>' }] }],
    };
    async function pointable(start: A11yReport = twoNodes) {
      const frames = createTrialFrames();
      const send = vi.fn<(msg: ToFrame) => void>();
      frames.connect('t1', { send, audit: vi.fn(async () => ({ ok: true as const, report: start })) });
      frames.reportA11y('t1', { ok: true, report: start });
      panel(frames);
      await flush();
      const highlights = () => send.mock.calls.map(([msg]) => msg).filter((msg) => msg.type === 'a11y.highlight');
      return { frames, send, highlights };
    }

    it.each([false, true])('shares highlight ownership across two panels (clear older first: %s)', async (olderFirst) => {
      const { frames, highlights } = await pointable();
      const second = panel(frames);
      await flush();
      const [firstButton, secondButton] = screen.getAllByRole('button', { name: 'Highlight #b' });
      act(() => firstButton!.focus());
      const hovered = within(second.view.container).getByText('#no-alt');
      fireEvent.mouseOver(hovered);
      expect(highlights().at(-1)?.targets).toEqual([['#no-alt']]);
      if (olderFirst) {
        const count = highlights().length;
        act(() => firstButton!.blur());
        expect(highlights()).toHaveLength(count);
        fireEvent.mouseLeave(secondButton!.closest('.fg-a11y__finding')!);
      } else {
        fireEvent.mouseLeave(secondButton!.closest('.fg-a11y__finding')!);
        expect(highlights().at(-1)?.targets).toEqual([['#b']]);
        act(() => firstButton!.blur());
      }
      expect(highlights().at(-1)?.targets).toEqual([]);
    });

    it('keeps the newer keyboard highlight when the pointer moves within a row', async () => {
      const { highlights } = await pointable();
      const selector = screen.getByText('#no-alt');
      const row = selector.closest('li')!;
      fireEvent.mouseOver(row);
      act(() => screen.getByRole('button', { name: 'Highlight #b' }).focus());
      fireEvent.mouseOver(selector, { relatedTarget: row });
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#b']] });
    });

    it('keeps the focused row highlighted after the pointer leaves the findings', async () => {
      const { highlights } = await pointable();
      act(() => screen.getByRole('button', { name: 'Highlight #b' }).focus());
      fireEvent.mouseOver(screen.getByText('Images must have alternate text'));
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#no-alt'], ['#b']] });
      fireEvent.mouseLeave(screen.getByText('#b').closest('.fg-a11y__finding')!);
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#b']] });
      act(() => screen.getByRole('button', { name: 'Highlight #b' }).blur());
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [] });
    });

    it('keeps the hovered finding highlighted after focus leaves', async () => {
      const { highlights } = await pointable();
      fireEvent.mouseOver(screen.getByText('Images must have alternate text'));
      act(() => screen.getByRole('button', { name: 'Highlight #b' }).focus());
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#b']] });
      act(() => screen.getByRole('button', { name: 'Highlight #b' }).blur());
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#no-alt'], ['#b']] });
    });

    it('highlights a row whose button is activated without the pointer or focus moving', async () => {
      const { highlights } = await pointable();
      const button = screen.getByRole('button', { name: 'Highlight #b' });
      act(() => {
        fireEvent.click(button);
      });
      expect(document.activeElement).toBe(button);
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#b']] });
      act(() => button.blur());
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [] });
    });

    it('drops a hovered finding the new report no longer lists, and does not relight it when it comes back', async () => {
      const { frames, highlights } = await pointable();
      fireEvent.mouseOver(screen.getByText('Images must have alternate text'));
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#no-alt'], ['#b']] });
      act(() => frames.reportA11y('t1', { ok: true, report: { ...twoNodes, violations: [] } }));
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [] });
      const before = highlights().length;
      act(() => frames.reportA11y('t1', { ok: true, report: twoNodes }));
      expect(highlights().slice(before).filter((msg) => msg.type === 'a11y.highlight' && msg.targets.length > 0)).toEqual([]);
    });

    it('keeps a hovered finding the new report still lists', async () => {
      const { frames, highlights } = await pointable();
      fireEvent.mouseOver(screen.getByText('#b'));
      act(() => frames.reportA11y('t1', { ok: true, report: { ...twoNodes } }));
      expect(highlights().at(-1)).toEqual({ type: 'a11y.highlight', targets: [['#b']] });
    });

    it('sends nothing pointed at to a connection that replaced the one it was pointed in, under the same trial', async () => {
      const { frames } = await pointable();
      fireEvent.mouseOver(screen.getByText('Images must have alternate text'));
      const next = vi.fn<(msg: ToFrame) => void>();
      act(() => {
        frames.connect('t1', { send: next, audit: () => new Promise(() => {}) });
        frames.reportA11y('t1', { ok: true, report: twoNodes });
      });
      await flush();
      expect(next.mock.calls.filter(([msg]) => msg.type === 'a11y.highlight' && msg.targets.length > 0)).toEqual([]);
    });
  });

  it('shows the message when axe could not run', async () => {
    const frames = createTrialFrames();
    frames.connect('t1', { send: vi.fn(), audit: vi.fn(async () => ({ ok: false as const, message: 'boom' })) });
    frames.reportA11y('t1', { ok: false, message: 'boom' });
    panel(frames);
    await flush();
    expect(screen.getByRole('alert').textContent).toContain('boom');
  });

  it('shows what a violation measured under its selector, and only the plain reason for a review item', async () => {
    const frames = createTrialFrames();
    const summary = 'Fix any of the following:\n  Element has insufficient color contrast of 1.50:1 (foreground #777777, background #888888, expected 4.5:1)';
    const measured: A11yReport = {
      ...report,
      violations: [
        {
          ...report.violations[0]!,
          id: 'color-contrast',
          nodes: [
            { target: ['#faint'], html: '<span>x</span>', failureSummary: summary },
            { target: ['#plain'], html: '<span>y</span>' },
          ],
        },
      ],
      incomplete: [
        {
          ...report.violations[0]!,
          id: 'color-contrast',
          nodes: [{ target: ['#glossy'], html: '<span>z</span>', failureSummary: 'Review this', reason: { key: 'pseudoContent' } }],
        },
      ],
    };
    frames.connect('t1', { send: vi.fn(), audit: vi.fn(async () => ({ ok: true as const, report: measured })) });
    frames.reportA11y('t1', { ok: true, report: measured });
    panel(frames);
    await flush();
    const item = (target: string) => screen.getByText(target).closest('li')!;
    const shown = item('#faint').querySelector('.fg-a11y__summary');
    expect(shown?.textContent).toBe(summary);
    expect(item('#plain').querySelector('.fg-a11y__reason')).toBeNull();
    expect(item('#glossy').textContent).not.toContain('Review this');
    expect(item('#glossy').textContent).toContain('::before or ::after');
  });

  it('says beside each review item why axe could not decide it', async () => {
    const frames = createTrialFrames();
    const reviewed: A11yReport = {
      ...report,
      violations: [],
      incomplete: [
        {
          id: 'color-contrast',
          impact: 'serious',
          help: 'Elements must meet minimum color contrast ratio thresholds',
          helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/color-contrast',
          description: 'Ensures the contrast between foreground and background colors meets WCAG 2 AA thresholds',
          nodes: [
            { target: ['#glossy'], html: '<span>Save</span>', reason: { key: 'pseudoContent', message: 'due to a pseudo element' } },
            { target: ['#odd'], html: '<span>?</span>', reason: { message: 'Could not parse color string wat(1)' } },
            { target: ['#bare'], html: '<span>x</span>' },
          ],
        },
      ],
    };
    frames.connect('t1', { send: vi.fn(), audit: vi.fn(async () => ({ ok: true as const, report: reviewed })) });
    frames.reportA11y('t1', { ok: true, report: reviewed });
    panel(frames);
    await flush();
    const item = (target: string) => screen.getByText(target).closest('li')!;
    expect(item('#glossy').textContent).toContain('a ::before or ::after box paints over or behind this text');
    expect(item('#odd').textContent).toContain('Could not parse color string wat(1)');
    expect(item('#bare').querySelector('.fg-a11y__reason')).toBeNull();
  });
});
