import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Track } from '@weasel-js/animator';
import { renderWithIcons } from '../../testing/withIcons';
import { Disabled, ReadOnly } from '../Disabled';
import { Timeline, type TimelineProps } from './Timeline';

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 20, width: 500, height: 20, toJSON: () => {} } as DOMRect;
  };
});

const TRACKS = [
  { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 500, value: 10 }], onTick: () => {} },
] as Track[];

function renderTimeline(wrap: (node: ReactNode) => ReactNode, props: Partial<TimelineProps> = {}) {
  const calls = {
    onChange: vi.fn(), onInput: vi.fn(), onSeek: vi.fn(), onSelectionChange: vi.fn(), onWindowChange: vi.fn(), onModeChange: vi.fn(),
  };
  renderWithIcons(<>{wrap(<Timeline tracks={TRACKS} duration={1000} playhead={0} {...calls} {...props} />)}</>);
  return calls;
}

const key = () => screen.getAllByTestId('timeline-key')[1]!;

/** A key dragged, stepped, and deleted, a key inserted, the ruler scrubbed and zoomed, and the Graph switch. */
function tryEverything() {
  fireEvent.pointerDown(key(), { clientX: 250, clientY: 10, button: 0 });
  fireEvent.pointerMove(document, { clientX: 400, clientY: 10 });
  fireEvent.pointerUp(document, { clientX: 400, clientY: 10 });
  act(() => key().focus());
  fireEvent.keyDown(key(), { key: 'ArrowLeft' });
  fireEvent.keyDown(key(), { key: 'Delete' });
  fireEvent.doubleClick(screen.getByTestId('timeline-lane-track'), { clientX: 100 });
  fireEvent.pointerDown(screen.getByTestId('timeline-ruler'), { clientX: 250, clientY: 5, button: 0 });
  fireEvent.pointerUp(document, { clientX: 250, clientY: 5 });
  fireEvent.wheel(screen.getByTestId('timeline-ruler'), { ctrlKey: true, deltaY: -Math.log(2) / 0.0015, clientX: 0 });
  fireEvent.click(screen.getByRole('switch', { name: 'Graph mode' }));
}

const EDITS = ['onChange', 'onInput', 'onSeek'] as const;
const LOOKS = ['onSelectionChange', 'onWindowChange', 'onModeChange'] as const;

describe('Timeline held', () => {
  it('unheld, every edit, scrub, selection, zoom, and mode change goes through', () => {
    const calls = renderTimeline((n) => n);
    tryEverything();
    for (const name of [...EDITS, ...LOOKS]) expect(calls[name], name).toHaveBeenCalled();
  });

  it('disabled with no reason refuses everything and takes its marks out of the tab order', () => {
    const calls = renderTimeline((n) => n, { disabled: true });
    tryEverything();
    for (const fn of Object.values(calls)) expect(fn).not.toHaveBeenCalled();
    expect(key().getAttribute('tabindex')).toBe('-1');
    expect(key().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('switch', { name: 'Graph mode' })).toBeDisabled();
    expect(screen.queryByTestId('timeline-key-ghost')).toBeNull();
  });

  it('disabled, keeps a selected segment through a press on empty lane space and Escape', () => {
    const props = { tracks: TRACKS, duration: 1000, playhead: 0, onChange: () => {}, onSeek: () => {} };
    const { rerender } = renderWithIcons(<Timeline {...props} />);
    fireEvent.click(screen.getByTestId('timeline-segment'));
    expect(screen.getByTestId('easing-preview')).toBeInTheDocument();
    rerender(<Timeline {...props} disabled />);
    fireEvent.pointerDown(screen.getByTestId('timeline-lane-track'), { clientX: 100, clientY: 10, button: 0 });
    fireEvent.keyDown(screen.getByTestId('timeline-root'), { key: 'Escape' });
    expect(screen.getByTestId('easing-preview')).toBeInTheDocument();
  });

  it('disabled for a reason refuses everything, keeps its marks reachable, and says why', () => {
    const calls = renderTimeline((n) => n, { disabled: true, disabledReason: 'Rendering' });
    tryEverything();
    for (const fn of Object.values(calls)) expect(fn).not.toHaveBeenCalled();
    expect(key().getAttribute('tabindex')).toBe('0');
    expect(key()).toHaveAccessibleDescription('Rendering');
    expect(screen.getByTestId('timeline-root').getAttribute('data-held')).toBe('disabled');
  });

  it('read-only still selects, zooms, and switches to the graph, and edits and scrubs nothing', () => {
    const calls = renderTimeline((n) => <ReadOnly reason="Shared">{n}</ReadOnly>);
    expect(key()).toHaveAccessibleDescription('Shared');
    tryEverything();
    for (const name of EDITS) expect(calls[name], name).not.toHaveBeenCalled();
    for (const name of LOOKS) expect(calls[name], name).toHaveBeenCalled();
  });

  it('read-only, the key editor and the transport are held', () => {
    const onPlay = vi.fn();
    const onLoopChange = vi.fn();
    const onChange = vi.fn();
    renderWithIcons(
      <Timeline
        readOnly tracks={TRACKS} duration={1000} playhead={0} onChange={onChange} onSeek={() => {}}
        selection={{ trackPath: [0], keyIndex: 1 }}
        renderKeyEditor={({ commit, key: k }) => <button type="button" onClick={() => commit({ ...k, value: 3 })}>Set</button>}
        transport={{ playing: false, loop: false, rate: 1, onPlayingChange: onPlay, onLoopChange, onRateChange: () => {} }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Set' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Loop' }));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(onLoopChange).not.toHaveBeenCalled();
    expect(onPlay).toHaveBeenCalled();
  });

  it('held, the easing picker shows it and the key editor is told', () => {
    const held: unknown[] = [];
    renderTimeline((n) => n, {
      readOnly: true, selection: { trackPath: [0], keyIndex: 1 },
      renderKeyEditor: (ctx) => { held.push(ctx.held); return null; },
    });
    expect(held.at(-1)).toBe('readOnly');
    fireEvent.click(screen.getByTestId('timeline-segment'));
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-readonly', 'true');
  });

  it('disabled, the key editor is told, and unheld, told nothing', () => {
    const held: unknown[] = [];
    const { rerender } = renderWithIcons(
      <Timeline tracks={TRACKS} duration={1000} playhead={0} onChange={() => {}} onSeek={() => {}} disabled selection={{ trackPath: [0], keyIndex: 1 }}
        renderKeyEditor={(ctx) => { held.push(ctx.held); return null; }} />,
    );
    expect(held.at(-1)).toBe('disabled');
    rerender(<Timeline tracks={TRACKS} duration={1000} playhead={0} onChange={() => {}} onSeek={() => {}} selection={{ trackPath: [0], keyIndex: 1 }}
      renderKeyEditor={(ctx) => { held.push(ctx.held); return null; }} />);
    expect(held.at(-1)).toBeUndefined();
  });

  it('nested scopes: the nearest reason wins, disabled={false} adds nothing, and disabled beats read-only', () => {
    const calls = renderTimeline(
      (n) => <ReadOnly><Disabled reason="Locked"><Disabled reason="Busy">{n}</Disabled></Disabled></ReadOnly>,
      { disabled: false },
    );
    tryEverything();
    for (const fn of Object.values(calls)) expect(fn).not.toHaveBeenCalled();
    expect(key()).toHaveAccessibleDescription('Busy');
  });
});

describe('Timeline ruler under a hold that changes mid-press', () => {
  const props = { tracks: TRACKS, duration: 1000, playhead: 0, onChange: () => {} };
  const ruler = () => screen.getByTestId('timeline-ruler');

  it('scrubs nothing from a press made while read-only once the hold lifts', () => {
    const onSeek = vi.fn();
    const { rerender } = renderWithIcons(<Timeline {...props} onSeek={onSeek} readOnly />);
    fireEvent.pointerDown(ruler(), { clientX: 250, clientY: 5, button: 0 });
    rerender(<Timeline {...props} onSeek={onSeek} />);
    fireEvent.pointerMove(document, { clientX: 300, clientY: 5 });
    fireEvent.pointerUp(document, { clientX: 300, clientY: 5 });
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('seeks nothing on Escape after a hold starts mid-scrub', () => {
    const onSeek = vi.fn();
    const { rerender } = renderWithIcons(<Timeline {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 250, clientY: 5, button: 0 });
    rerender(<Timeline {...props} onSeek={onSeek} readOnly />);
    onSeek.mockClear();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onSeek).not.toHaveBeenCalled();
  });
});

describe('Timeline held, in graph mode', () => {
  const graph = () => document.querySelector<SVGSVGElement>('svg[role="group"]')!;
  const graphKey = () => document.querySelectorAll<SVGElement>('[data-keyframe-index]')[1]!;

  it('unheld, a graphed key steps', () => {
    const calls = renderTimeline((n) => n, { mode: 'graph' });
    fireEvent.keyDown(graphKey(), { key: 'ArrowUp' });
    expect(calls.onChange).toHaveBeenCalled();
  });

  it('disabled with no reason, the graph is out of reach and steps nothing', () => {
    const calls = renderTimeline((n) => <Disabled>{n}</Disabled>, { mode: 'graph' });
    expect(graph().parentElement).toHaveAttribute('inert');
    fireEvent.keyDown(graphKey(), { key: 'ArrowUp' });
    expect(calls.onChange).not.toHaveBeenCalled();
  });

  it('held for a reason, the graph stays reachable, is marked, and is described by the reason the timeline tells', () => {
    const calls = renderTimeline((n) => <ReadOnly reason="Shared">{n}</ReadOnly>, { mode: 'graph' });
    expect(graph().parentElement).not.toHaveAttribute('inert');
    expect(graph()).toHaveAttribute('data-held', 'readOnly');
    expect(graph()).toHaveAccessibleDescription('Shared');
    expect(screen.getAllByText('Shared')).toHaveLength(1);
    fireEvent.keyDown(graphKey(), { key: 'ArrowUp' });
    expect(calls.onChange).not.toHaveBeenCalled();
  });

  it('disabled with no reason, its graphed keys and segments leave the tab order', () => {
    renderTimeline((n) => n, { mode: 'graph', disabled: true });
    const marks = [...document.querySelectorAll('[data-keyframe-index], [data-segment-index]')];
    expect(marks.length).toBeGreaterThan(0);
    for (const m of marks) expect(m.getAttribute('tabindex')).toBe('-1');
  });

  it('disabled for a reason, its graphed keys carry the reason as the dope sheet\'s do', () => {
    renderTimeline((n) => n, { mode: 'graph', disabled: true, disabledReason: 'Rendering' });
    const k = graphKey();
    expect(k.getAttribute('tabindex')).toBe('0');
    expect(k.getAttribute('aria-disabled')).toBe('true');
    const described = k.getAttribute('aria-describedby');
    expect(described).toBeTruthy();
    expect(document.getElementById(described!)?.textContent).toContain('Rendering');
  });

  it('disabled, leaves the wheel over its ruler to the page', () => {
    renderTimeline((n) => n, { disabled: true, window: { from: 0, to: 500 } });
    const ruler = screen.getByTestId('timeline-ruler');
    expect(fireEvent.wheel(ruler, { deltaY: 50 })).toBe(true);
    expect(fireEvent.wheel(ruler, { deltaY: -100, ctrlKey: true, clientX: 250 })).toBe(true);
  });
});
