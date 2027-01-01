import { fireEvent, render, screen, within } from '@testing-library/react';
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { Disabled, ReadOnly } from '../Disabled';
import { SpanStrip } from './SpanStrip';
import { SpanStrips, rulerTicks } from './SpanStrips';
import { atFraction, msAtFraction, placeSpans, spanAt, spokenAt, stripWindow, type SpanStripSpan } from './spanLayout';

const SPANS: SpanStripSpan[] = [
  { id: 'a', label: 'review', ms: 300, state: 'done', color: 'red' },
  { id: 'b', label: 'fix', ms: 600, state: 'active' },
  { id: 'c', label: 'patch', ms: 100 },
];

describe('spanLayout', () => {
  it('splits a strip into a stripe per track, each track chaining its own spans', () => {
    const placed = placeSpans([
      { id: 'a', label: 'a', ms: 30 }, { id: 'b', label: 'b', ms: 50, track: 1 },
      { id: 'c', label: 'c', ms: 20 }, { id: 'd', label: 'd', ms: 10, track: 1 },
    ], { from: 0, to: 100 });
    expect(placed.map((p) => [p.span.id, p.start, p.end, p.track, p.tracks])).toEqual([
      ['a', 0, 30, 0, 2], ['b', 0, 50, 1, 2], ['c', 30, 50, 0, 2], ['d', 50, 60, 1, 2],
    ]);
    expect(placeSpans([{ id: 'a', label: 'a', ms: 1 }], { from: 0, to: 1 })[0]!.tracks).toBe(1);
  });

  it('places a span covering several tracks after the latest end on any of them', () => {
    const placed = placeSpans([
      { id: 'a', label: 'a', ms: 30 }, { id: 'b', label: 'b', ms: 50, track: 1 }, { id: 'both', label: 'both', ms: 10, trackSpan: 2 },
    ], { from: 0, to: 100 });
    expect(placed.map((p) => [p.span.id, p.start, p.track, p.trackSpan, p.tracks])).toEqual([
      ['a', 0, 0, 1, 2], ['b', 0, 1, 1, 2], ['both', 50, 0, 2, 2],
    ]);
  });

  const WIN = stripWindow(SPANS);

  it('lays spans with no start end to end, the window running to where the last ends', () => {
    expect(WIN).toEqual({ from: 0, to: 1000 });
    expect(placeSpans(SPANS, WIN).map((p) => [p.from, p.share])).toEqual([[0, 0.3], [0.3, 0.6], [0.9, 0.1]]);
  });

  it('places a span with a start where it starts, the ones after it following on', () => {
    const win = { from: 1000, to: 3000 };
    const placed = placeSpans([{ id: 'a', label: 'a', ms: 200, start: 1400 }, { id: 'b', label: 'b', ms: 400 }, { id: 'c', label: 'c', ms: 100, start: 2600 }], win);
    expect(placed.map((p) => [p.start, p.end])).toEqual([[1400, 1600], [1600, 2000], [2600, 2700]]);
    expect(placed[0]!.from).toBeCloseTo(0.2);
    expect(placed[1]!.share).toBeCloseTo(0.2);
  });

  it('places the playhead along the window, held inside it', () => {
    expect(atFraction(WIN, 450)).toBeCloseTo(0.45);
    expect(atFraction(WIN, -10)).toBe(0);
    expect(atFraction(WIN, 5000)).toBe(1);
    expect(msAtFraction(WIN, 0.5)).toBe(500);
  });

  it('finds the span holding a moment, or the last to start before it in a gap', () => {
    const placed = placeSpans(SPANS, WIN);
    expect(spanAt(placed, 0)?.id).toBe('a');
    expect(spanAt(placed, 300)?.id).toBe('b');
    expect(spanAt(placed, 950)?.id).toBe('c');
    expect(spokenAt(placed, WIN, 450)).toBe('fix, 45% through');
    const gappy = placeSpans([{ id: 'a', label: 'a', ms: 10, start: 0 }, { id: 'b', label: 'b', ms: 10, start: 50 }], { from: 0, to: 100 });
    expect(spanAt(gappy, 30)?.id).toBe('a');
  });

  it('names the span where the playhead is held, for a moment outside the window', () => {
    const win = { from: 100, to: 200 };
    const placed = placeSpans([{ id: 'a', label: 'before', ms: 100, start: 0 }, { id: 'b', label: 'shown', ms: 100 }], win);
    expect(spokenAt(placed, win, 50)).toBe('shown, 0% through');
  });

  it('keeps invisible spans out of occupancy and announcements', () => {
    const win = { from: 0, to: 100 };
    const review = { id: 'review', label: 'Review', start: 0, ms: 10 };
    const upload = { id: 'upload', label: 'Upload', start: 50, ms: 0 };
    const fix = { id: 'fix', label: 'Fix', start: 100, ms: 20 };
    const placed = placeSpans([review, upload, fix], win);
    expect(placed[0]!.open).toBe(true);
    expect(spokenAt(placed, win, 60)).toBe('Review, 60% through');
    expect(spokenAt(placed, win, 100)).toBe('Review, 100% through');
  });

  it('has the same label occupancy and lookup after removing invisible spans', async () => {
    const win = { from: 0, to: 100 };
    const spans = fc.array(fc.record({
      start: fc.integer({ min: -30, max: 130 }),
      ms: fc.nat(40),
      track: fc.nat(2),
      trackSpan: fc.integer({ min: 1, max: 2 }),
    }));
    await fc.assert(fc.property(spans, fc.integer({ min: 0, max: 100 }), (given, at) => {
      const placed = placeSpans(given.map((span, i) => ({ ...span, id: String(i), label: String(i) })), win);
      const visible = placed.filter((p) => p.visible);
      const onlyVisible = placeSpans(visible.map((p) => p.span), win);
      expect(spanAt(placed, at)).toBe(spanAt(onlyVisible, at));
      expect(visible.map((p) => p.open)).toEqual(onlyVisible.map((p) => p.open));
    }));
  });

  it('follows the latest end on a track, not the last span placed on it', () => {
    const placed = placeSpans([
      { id: 'a', label: 'a', ms: 10 }, { id: 'b', label: 'b', ms: 3, start: 2 }, { id: 'c', label: 'c', ms: 4 },
    ], { from: 0, to: 20 });
    expect(placed.map((p) => [p.start, p.end])).toEqual([[0, 10], [2, 5], [10, 14]]);
  });
});

describe('open spans', () => {
  it('marks a span open where nothing starts at or after its end on a stripe it covers', () => {
    const placed = placeSpans([
      { id: 'a', label: 'a', ms: 10, start: 0 }, { id: 'b', label: 'b', ms: 10, start: 10 },
      { id: 'c', label: 'c', ms: 30, start: 0, track: 1 },
      { id: 'd', label: 'd', ms: 5, start: 40, track: 0, trackSpan: 2 },
    ], { from: 0, to: 60 });
    expect(Object.fromEntries(placed.map((p) => [p.span.id, p.open]))).toEqual({ a: false, b: false, c: false, d: true });
    expect(placeSpans([{ id: 'a', label: 'a', ms: 1 }], { from: 0, to: 1 })[0]!.open).toBe(true);
  });

  it('closes the first of one span object given twice, which the second follows', () => {
    const step: SpanStripSpan = { id: 'step', label: 'a long label on a short step', ms: 1 };
    expect(placeSpans([step, step], { from: 0, to: 10 }).map((p) => p.open)).toEqual([false, true]);
  });

  it('lays out a trace of 200 000 spans', () => {
    const spans = Array.from({ length: 200_000 }, (_, i): SpanStripSpan => ({ id: String(i), label: '', ms: 1, track: i % 3 }));
    const win = stripWindow(spans);
    expect(win.to).toBe(66_667);
    const placed = placeSpans(spans, win);
    expect(placed[0]!.tracks).toBe(3);
    expect(placed.filter((p) => p.open)).toHaveLength(3);
  });
});

describe('SpanStrip', () => {
  it('draws two spans that share an id as two segments, without a key clash', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container, rerender } = render(<SpanStrip spans={[{ id: 'fix', label: 'one', ms: 300 }, { id: 'fix', label: 'two', ms: 600 }, { id: 'end', label: 'end', ms: 100 }]} at={0} aria-label="lane" />);
    rerender(<SpanStrip spans={[{ id: 'fix', label: 'two', ms: 600 }, { id: 'end', label: 'end', ms: 400 }]} at={0} aria-label="lane" />);
    expect(error.mock.calls.filter(([m]) => String(m).includes('same key'))).toEqual([]);
    error.mockRestore();
    expect(container.querySelectorAll('[title="two"]').length).toBe(1);
    expect(container.querySelectorAll('[title="one"]').length).toBe(0);
  });

  it('stacks two rows that share an id without a key clash', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<SpanStrips window={{ from: 0, to: 100 }} rows={[{ id: 'r', spans: SPANS, lead: 'one', 'aria-label': 'one' }, { id: 'r', spans: SPANS, lead: 'two', 'aria-label': 'two' }]} />);
    expect(error.mock.calls.filter(([m]) => String(m).includes('same key'))).toEqual([]);
    error.mockRestore();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('is a meter without onSeek, with its value spoken', () => {
    render(<SpanStrip spans={SPANS} at={450} aria-label="lane" valueText="fixing, 2 minutes in" />);
    const meter = screen.getByRole('meter', { name: 'lane' });
    expect(meter).toHaveAttribute('aria-valuenow', '450');
    expect(meter).toHaveAttribute('aria-valuemax', '1000');
    expect(meter).toHaveAttribute('aria-valuetext', 'fixing, 2 minutes in');
    expect(meter).not.toHaveAttribute('tabindex');
  });

  it("sets its playhead and each segment's place as custom properties, never through a style prop", () => {
    const { container } = render(<SpanStrip spans={SPANS} at={450} aria-label="lane" />);
    expect(screen.getByRole('meter').style.getPropertyValue('--at')).toBe('0.45000');
    const fix = container.querySelectorAll<HTMLElement>('[data-state="active"]')[0]!;
    expect([fix.style.getPropertyValue('--span-from'), fix.style.getPropertyValue('--span-share')]).toEqual(['0.30000', '0.60000']);
  });

  it('gives a fractional window its own values, unrounded', () => {
    render(<SpanStrip spans={[{ id: 'a', label: 'a', ms: 0.3, start: 0.1 }]} window={{ from: 0.1, to: 0.4 }} at={0.25} aria-label="lane" />);
    const meter = screen.getByRole('meter');
    expect(['aria-valuemin', 'aria-valuenow', 'aria-valuemax'].map((a) => meter.getAttribute(a))).toEqual(['0.1', '0.25', '0.4']);
  });

  it('draws on a window it is given, its value in that time', () => {
    render(<SpanStrip spans={[{ id: 'a', label: 'a', ms: 100, start: 1200 }]} window={{ from: 1000, to: 2000 }} at={1500} aria-label="lane" />);
    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuemin', '1000');
    expect(meter).toHaveAttribute('aria-valuenow', '1500');
    expect(meter.style.getPropertyValue('--at')).toBe('0.50000');
  });

  it('labels each span, and colors the played copy from each span', () => {
    const { container } = render(<SpanStrip spans={SPANS} at={450} aria-label="lane" />);
    expect(screen.getAllByText('review')).toHaveLength(2);
    const played = [...container.querySelectorAll<HTMLElement>('[role="meter"] > [data-state]')];
    expect(played.map((el) => el.dataset.state)).toEqual(['done', 'active', 'pending']);
    expect(played.map((el) => el.querySelector(':scope > [data-fill][aria-hidden][inert]')?.textContent)).toEqual(['review', 'fix', 'patch']);
    expect(played[0]!.style.getPropertyValue('--span-color')).toBe('red');
    expect(played[1]!.style.getPropertyValue('--span-color')).toBe('');
    expect(played.map((el) => el.hasAttribute('data-played'))).toEqual([true, true, false]);
  });

  it('is a slider with onSeek: arrows step, Home and End go to the ends', () => {
    const onSeek = vi.fn();
    render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider', { name: 'lane' });
    expect(slider).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(onSeek).toHaveBeenLastCalledWith(460, false);
    fireEvent.keyDown(slider, { key: 'ArrowLeft', shiftKey: true });
    expect(onSeek).toHaveBeenLastCalledWith(350, false);
    fireEvent.keyDown(slider, { key: 'End' });
    expect(onSeek).toHaveBeenLastCalledWith(1000, false);
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(onSeek).toHaveBeenLastCalledWith(0, false);
  });

  it('steps an arrow from the end it shows when the moment lies outside the window', () => {
    const onSeek = vi.fn();
    const { rerender } = render(<SpanStrip spans={SPANS} window={{ from: 0, to: 1000 }} at={1500} aria-label="lane" onSeek={onSeek} />);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'lane' }), { key: 'ArrowLeft' });
    expect(onSeek).toHaveBeenLastCalledWith(990, false);
    rerender(<SpanStrip spans={SPANS} window={{ from: 0, to: 1000 }} at={-500} aria-label="lane" onSeek={onSeek} />);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'lane' }), { key: 'ArrowRight' });
    expect(onSeek).toHaveBeenLastCalledWith(10, false);
  });

  it('leaves pointer and keyboard input to a control in a span', () => {
    const onSeek = vi.fn();
    const spans = [{ ...SPANS[0]!, content: <button type="button">Details</button> }];
    render(<SpanStrip spans={spans} at={150} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 22, right: 200, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
    const details = screen.getByRole('button', { name: 'Details' });
    fireEvent.pointerDown(details, { clientX: 100, pointerId: 1 });
    expect(fireEvent.keyDown(details, { key: 'End' })).toBe(true);
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('holds while pressed, lets go on release, and goes back where it began on a lost pointer', () => {
    const onSeek = vi.fn();
    render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 22, right: 200, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(slider, { clientX: 100, pointerId: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(500, true);
    fireEvent.pointerMove(slider, { clientX: 150, pointerId: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(750, true);
    fireEvent.pointerUp(slider, { clientX: 160, pointerId: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(800, false);
    fireEvent.pointerDown(slider, { clientX: 20, pointerId: 2 });
    fireEvent.pointerCancel(slider, { pointerId: 2 });
    expect(onSeek).toHaveBeenLastCalledWith(450, false);
  });

  it('goes back where it began on Escape', () => {
    const onSeek = vi.fn();
    render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 22, right: 200, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(slider, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(slider, { clientX: 150, pointerId: 1 });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onSeek).toHaveBeenLastCalledWith(450, false);
  });

  it('ignores a second pointer while one holds', () => {
    const onSeek = vi.fn();
    const { rerender } = render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 22, right: 200, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(slider, { clientX: 20, pointerId: 1 });
    fireEvent.pointerMove(slider, { clientX: 60, pointerId: 1 });
    rerender(<SpanStrip spans={SPANS} at={300} aria-label="lane" onSeek={onSeek} />);
    const calls = onSeek.mock.calls.length;
    fireEvent.pointerDown(slider, { clientX: 180, pointerId: 2 });
    fireEvent.pointerMove(slider, { clientX: 190, pointerId: 2 });
    fireEvent.pointerUp(slider, { clientX: 190, pointerId: 2 });
    expect(onSeek).toHaveBeenCalledTimes(calls);
    fireEvent.pointerCancel(slider, { pointerId: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(450, false);
  });

  it('lets go of a hold when onSeek goes away mid-drag, and seeks on a press once it is back', () => {
    const onSeek = vi.fn();
    const { rerender } = render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const rect = () => ({ left: 0, width: 200, top: 0, height: 22, right: 200, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
    screen.getByRole('slider').getBoundingClientRect = rect;
    fireEvent.pointerDown(screen.getByRole('slider'), { clientX: 20, pointerId: 1 });
    rerender(<SpanStrip spans={SPANS} at={450} aria-label="lane" />);
    fireEvent.pointerUp(screen.getByRole('meter'), { clientX: 20, pointerId: 1 });
    rerender(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = rect;
    fireEvent.pointerDown(slider, { clientX: 100, pointerId: 2 });
    expect(onSeek).toHaveBeenLastCalledWith(500, true);
  });

  it.each([
    { source: 'prop', kind: 'disabled', attr: 'aria-disabled' },
    { source: 'prop', kind: 'readOnly', attr: 'aria-readonly' },
    { source: 'scope', kind: 'disabled', attr: 'aria-disabled' },
    { source: 'scope', kind: 'readOnly', attr: 'aria-readonly' },
  ] as const)('refuses seeking when held by $kind $source', ({ source, kind, attr }) => {
    const onSeek = vi.fn();
    const Scope = kind === 'disabled' ? Disabled : ReadOnly;
    const strip = (held: boolean) => (
      <Scope when={source === 'scope' && held}>
        <SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} {...{ [kind]: source === 'prop' && held }} />
      </Scope>
    );
    const { rerender } = render(strip(false));
    let slider = screen.getByRole('slider');
    slider.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 22, right: 200, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(slider, { clientX: 100, pointerId: 1 });
    expect(onSeek.mock.calls).toEqual([[500, true]]);
    rerender(strip(true));
    slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute(attr, 'true');
    expect(slider).not.toHaveAttribute('data-seekable');
    fireEvent.pointerUp(slider, { clientX: 150, pointerId: 1 });
    fireEvent.pointerDown(slider, { clientX: 150, pointerId: 2 });
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(onSeek.mock.calls).toEqual([[500, true], [450, false]]);
  });

  it('seeks only on a primary-button press', () => {
    const onSeek = vi.fn();
    render(<SpanStrip spans={SPANS} at={450} aria-label="lane" onSeek={onSeek} />);
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 22, right: 200, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(slider, { clientX: 100, pointerId: 1, button: 2 });
    fireEvent.pointerMove(slider, { clientX: 150, pointerId: 1 });
    fireEvent.pointerUp(slider, { clientX: 150, pointerId: 1, button: 2 });
    fireEvent.pointerDown(slider, { clientX: 100, pointerId: 2, button: 1 });
    expect(onSeek).not.toHaveBeenCalled();
  });
});

describe('SpanStrips', () => {
  it('stacks a strip per row on one clock, each with its lead, and one playhead for all', () => {
    const { container } = render(
      <SpanStrips aria-label="lanes" window={{ from: 0, to: 2000 }} at={700} ruler={{ steps: [100, 500], format: (ms) => `${ms}` }} rows={[
        { id: 'a', spans: SPANS, 'aria-label': 'core.ops', lead: <b>core.ops</b> },
        { id: 'b', spans: [{ id: 'x', label: 'late', ms: 300, start: 900 }], 'aria-label': 'geom', valueText: 'geom, waiting' },
      ]} />,
    );
    const rows = within(screen.getByRole('list', { name: 'lanes' })).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByRole('meter', { name: 'core.ops' })).toHaveAttribute('aria-valuemax', '2000');
    expect(within(rows[0]!).getByText('core.ops', { selector: 'b' })).toBeInTheDocument();
    expect(within(rows[1]!).getByRole('meter')).toHaveAttribute('aria-valuetext', 'geom, waiting');
    const stack = container.firstElementChild as HTMLElement;
    expect([stack.style.getPropertyValue('--rows'), stack.style.getPropertyValue('--at')]).toEqual(['2', '0.35000']);
  });
});

describe('SpanStrips without a playhead', () => {
  it('draws no line, plays every strip to its end, and fills each span as far as it says', () => {
    const { container } = render(
      <SpanStrips window={{ from: 0, to: 3 }} rows={[{ id: 'a', 'aria-label': 'core.ops', spans: [
        { id: 'x', label: 'x', ms: 1, fill: 1 }, { id: 'y', label: 'y', ms: 1, fill: 0.4 }, { id: 'z', label: 'z', ms: 1, fill: 0 },
      ] }]} />,
    );
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '3');
    const played = [...container.querySelectorAll<HTMLElement>('[role="meter"] > [data-state]')];
    expect(played.map((el) => el.style.getPropertyValue('--span-fill'))).toEqual(['1.0000', '0.4000', '0.0000']);
    expect(container.querySelectorAll('ul ~ span[aria-hidden]')).toHaveLength(0);
  });
  it('fills a span with a NaN fill not at all, and gives one with a NaN length none', () => {
    const { container } = render(
      <SpanStrips window={{ from: 0, to: 2 }} rows={[{ id: 'a', 'aria-label': 'core.ops', spans: [
        { id: 'x', label: 'x', ms: 1, fill: 0 / 0 }, { id: 'y', label: 'y', ms: Number.NaN },
      ] }]} />,
    );
    const played = [...container.querySelectorAll<HTMLElement>('[role="meter"] > [data-state]')];
    expect(played.map((el) => el.style.getPropertyValue('--span-fill'))).toEqual(['0.0000', '1.0000']);
    expect(played.map((el) => el.style.getPropertyValue('--span-share'))).toEqual(['0.50000', '0.00000']);
  });
});

describe('rulerTicks', () => {
  it('takes the first step that keeps ticks far enough apart, on whole steps from the origin', () => {
    const ruler = { steps: [5, 10, 30], origin: 2, format: (ms: number) => `t${ms}` };
    expect(rulerTicks({ from: 0, to: 100 }, 640, ruler).map((t) => t.at)).toEqual([2, 12, 22, 32, 42, 52, 62, 72, 82, 92]);
    expect(rulerTicks({ from: 0, to: 100 }, 200, ruler).map((t) => t.at)).toEqual([2, 62]);
    expect(rulerTicks({ from: 0, to: 100 }, 400, ruler).map((t) => t.at)).toEqual([2, 32, 62, 92]);
    expect(rulerTicks({ from: 0, to: 100 }, 200, ruler)[0]!.label).toBe('t2');
    expect(rulerTicks({ from: 0, to: 100 }, 0, ruler)).toEqual([]);
  });

  it('thins the last step to a whole multiple when no step spaces the ticks far enough apart', () => {
    const ticks = rulerTicks({ from: 0, to: 86_400_000 }, 800, { steps: [1000], format: String });
    expect(ticks).toHaveLength(13);
    expect(ticks[1]!.at - ticks[0]!.at).toBe(6_912_000);
  });

  it('lands on the window\'s end under a fractional step', () => {
    expect(rulerTicks({ from: 0, to: 0.7 }, 640, { steps: [0.1], format: String }).at(-1)!.at).toBeCloseTo(0.7, 12);
    expect(rulerTicks({ from: 0, to: 0.7 }, 640, { steps: [0.1], format: String })).toHaveLength(8);
  });

  it('throws on a step that is not positive', () => {
    for (const st of [0, -5]) {
      expect(() => rulerTicks({ from: 0, to: 100 }, 640, { steps: [st], format: String })).toThrow(RangeError);
    }
  });

  it('returns on a window whose tick index passes 2^53', () => {
    const win = { from: 1_700_000_000_000, to: 1_700_000_000_000.001 };
    const ticks = rulerTicks(win, 1024, { steps: [0.0001], format: String });
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks.length).toBeLessThanOrEqual(11);
    expect(new Set(ticks.map((t) => t.at)).size).toBe(ticks.length);
  });
});

it('keeps an implicit span after a predecessor clipped by the window', () => {
  const spans = [{ id: 'a', label: 'a', start: 0, ms: 100 }, { id: 'b', label: 'b', ms: 200 }];
  expect(placeSpans(spans, { from: 150, to: 400 }).map(({ start, end }) => [start, end])).toEqual([[0, 100], [100, 300]]);
});

it('closes labels over occupied stripes and outside the window', () => {
  const spans = [
    { id: 'base', label: 'Base', start: 100, ms: 900 },
    { id: 'overlay', label: 'Overlay', start: 200, ms: 40, trackSpan: 2 },
    { id: 'before', label: 'Before', start: 90, ms: 10, track: 2 },
    { id: 'point', label: 'Point', start: 300, ms: 0, track: 2 },
    { id: 'after', label: 'After', start: 1000, ms: 10, track: 3 },
  ];
  expect(placeSpans(spans, { from: 100, to: 1000 }).map((span) => span.open)).toEqual([true, false, false, false, false]);
});

describe('what the window shows of a span', () => {
  const win = { from: 1000, to: 2000 };
  const spans: SpanStripSpan[] = [
    { id: 'before', label: 'before', start: 0, ms: 1000 },
    { id: 'across', label: 'across', start: 500, ms: 1000 },
    { id: 'point', label: 'point', start: 1600, ms: 0 },
    { id: 'inside', label: 'inside', start: 1700, ms: 100 },
    { id: 'after', label: 'after', start: 2000, ms: 100 },
  ];

  it('is visible only where some positive length lies inside it, and starts at the window for one begun before', () => {
    const placed = placeSpans(spans, win);
    expect(placed.map((p) => p.visible)).toEqual([false, true, false, true, false]);
    expect(placed.map((p) => p.shownFrom)).toEqual([0, 0, 0.6, 0.7, 1]);
    expect(placed[1]!.from).toBeCloseTo(-0.5);
    expect(placed.map((p) => p.open)).toEqual([false, false, false, true, false]);
  });

  it('never opens a zero-length span, whatever follows it', () => {
    expect(placeSpans([{ id: 'p', label: 'p', start: 500, ms: 0 }], { from: 0, to: 1000 })[0]!.open).toBe(false);
  });

  it('draws a seam only at the end of a visible span ending inside the window', () => {
    const { container } = render(<SpanStrip spans={spans} window={win} at={1500} aria-label="lane" />);
    const seams = [...container.querySelectorAll<HTMLElement>('[role="meter"] > span[aria-hidden]')]
      .map((el) => el.style.getPropertyValue('--seam-at')).filter(Boolean);
    expect(seams).toHaveLength(2);
    expect(Number(seams[0])).toBeCloseTo(0.5);
    expect(Number(seams[1])).toBeCloseTo(0.8);
  });

  it('takes a span with no visible part out of reach, and insets the label of one begun before the window', () => {
    const { container } = render(<SpanStrip spans={spans} window={win} at={1500} aria-label="lane" />);
    const segments = [...container.querySelectorAll<HTMLElement>('[role="meter"] > [data-state]')];
    expect(segments.map((el) => el.hasAttribute('inert'))).toEqual([true, false, true, false, true]);
    expect(segments[1]!.style.getPropertyValue('--span-inset')).toBe('0.50000');
    expect(segments[3]!.style.getPropertyValue('--span-inset')).toBe('0.00000');
  });
});

it('announces the topmost span on the first occupied stripe', () => {
  const spans = [
    { id: 'base', label: 'Base', start: 0, ms: 1000, track: 1 },
    { id: 'overlay', label: 'Overlay', start: 250, ms: 500, trackSpan: 2 },
    { id: 'other', label: 'Other', start: 0, ms: 1000, track: 2 },
  ];
  expect(spanAt(placeSpans(spans, { from: 0, to: 1000 }), 500)?.id).toBe('overlay');
});
