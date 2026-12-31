import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { I18nProvider } from '../../useFieldLocale';
import { TimeRuler } from './TimeRuler';

const TRACK_WIDTH = 500;

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return {
      x: 0, y: 0, top: 0, left: 0, right: TRACK_WIDTH, bottom: 24,
      width: TRACK_WIDTH, height: 24, toJSON: () => {},
    } as DOMRect;
  };
});

const props = {
  window: { from: 0, to: 1000 },
  bounds: { from: 0, to: 1000 },
  playhead: 250,
  onSeek: () => {},
  onWindowChange: () => {},
};

const ruler = (): HTMLElement => screen.getByTestId('timeline-ruler');
const tickLabels = (): (string | null)[] => [...ruler().querySelectorAll('[data-tick-at]')].map((el) => el.textContent);

describe('TimeRuler', () => {
  it('seeks no time with no place on the ruler', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} window={{ from: 0, to: Infinity }} bounds={{ from: 0, to: Infinity }} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 250, clientY: 5, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 5 });
    fireEvent.pointerUp(document, { clientX: 300, clientY: 5 });
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('bounds a press, drag, and End to the current duration when the window extends past it', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} window={{ from: 500, to: 1500 }} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 450, clientY: 5, button: 0 });
    expect(onSeek).toHaveBeenLastCalledWith(1000);
    fireEvent.pointerMove(document, { clientX: 500, clientY: 5 });
    expect(onSeek).toHaveBeenLastCalledWith(1000);
    fireEvent.pointerUp(document, { clientX: 500, clientY: 5 });
    fireEvent.keyDown(ruler(), { key: 'End' });
    expect(onSeek).toHaveBeenLastCalledWith(1000);
  });

  it('draws the playhead at its start in an empty window, where a lane draws a key at that time', () => {
    render(<TimeRuler {...props} window={{ from: 0, to: 0 }} bounds={{ from: 0, to: 0 }} playhead={0} />);
    expect(screen.getByTestId('timeline-playhead').style.left).toBe('0%');
  });

  it('starts no scrub from a press made with no onSeek, though one arrives before the release', () => {
    const onSeek = vi.fn();
    const { rerender } = render(<TimeRuler {...props} onSeek={undefined} />);
    fireEvent.pointerDown(ruler(), { clientX: 250, button: 0 });
    rerender(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerMove(document, { clientX: 300 });
    fireEvent.pointerUp(document, { clientX: 300 });
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('ends a scrub whose onSeek is taken away, so Escape after it seeks nothing', () => {
    const onSeek = vi.fn();
    const { rerender } = render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 300, button: 0 });
    rerender(<TimeRuler {...props} onSeek={undefined} />);
    onSeek.mockClear();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.pointerMove(document, { clientX: 350 });
    rerender(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerMove(document, { clientX: 400 });
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('seeks through the window on screen when it changes mid-scrub', () => {
    const onSeek = vi.fn();
    const { rerender } = render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 250, button: 0 });
    rerender(<TimeRuler {...props} window={{ from: 1000, to: 2000 }} bounds={{ from: 0, to: 2000 }} onSeek={onSeek} />);
    fireEvent.pointerMove(document, { clientX: 250, clientY: 1 });
    expect(onSeek.mock.calls).toEqual([[500], [1500]]);
  });

  it('renders tick labels', () => {
    render(<TimeRuler {...props} />);
    expect(tickLabels().length).toBeGreaterThan(1);
  });

  it('labels every tick differently at the narrowest zoom', () => {
    for (const window of [{ from: 0, to: 1 }, { from: 1000, to: 1001 }]) {
      const { unmount } = render(<TimeRuler {...props} window={window} />);
      const labels = tickLabels();
      expect(labels.length).toBeGreaterThan(2);
      expect(new Set(labels).size).toBe(labels.length);
      unmount();
    }
  });

  it('labels whole milliseconds and seconds without decimals', () => {
    render(<TimeRuler {...props} window={{ from: 0, to: 2000 }} bounds={{ from: 0, to: 2000 }} />);
    const labels = tickLabels();
    expect(labels).toContain('0ms');
    expect(labels).toContain('500ms');
    expect(labels).toContain('1s');
    expect(labels).toContain('1.50s');
  });

  it('positions the playhead at its fraction of the window', () => {
    render(<TimeRuler {...props} />);
    expect(screen.getByTestId('timeline-playhead')).toHaveStyle({ left: '25%' });
  });

  it('scrubs to the pointer on pointerdown', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0 });
    expect(onSeek).toHaveBeenCalledWith(200);
  });

  it('scrubs continuously through a drag', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 5 });
    fireEvent.pointerUp(document, { clientX: 300, clientY: 5 });
    expect(onSeek).toHaveBeenLastCalledWith(600);
  });

  it('seeks to where the pointer is released, though no move reached it first', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0 });
    fireEvent.pointerMove(document, { clientX: 250, clientY: 5 });
    fireEvent.pointerUp(document, { clientX: 350, clientY: 5 });
    expect(onSeek).toHaveBeenLastCalledWith(700);
  });

  it('opens no scrub when its first seek unmounts the ruler', () => {
    const onSeek = vi.fn();
    let unmount = (): void => {};
    const closes = (t: number): void => { onSeek(t); unmount(); };
    ({ unmount } = render(<TimeRuler {...props} onSeek={closes} />));
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 5 });
    expect(onSeek.mock.calls).toEqual([[200]]);
  });

  it('seeks from the keyboard as a slider: a hundredth of the window per arrow, ten with Shift, the bounds on Home and End', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    const slider = screen.getByRole('slider', { name: 'Playhead' });
    expect(slider.tabIndex).toBe(0);
    expect(slider.getAttribute('aria-valuenow')).toBe('250');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(slider, { key: 'ArrowLeft', shiftKey: true });
    fireEvent.keyDown(slider, { key: 'Home' });
    fireEvent.keyDown(slider, { key: 'End' });
    expect(onSeek.mock.calls).toEqual([[260], [150], [0], [1000]]);
  });

  it('is no slider without onSeek', () => {
    render(<TimeRuler {...props} onSeek={undefined} />);
    expect(screen.queryByRole('slider')).toBeNull();
    expect(ruler().hasAttribute('tabindex')).toBe(false);
  });

  it('stops scrubbing after pointerup', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0 });
    fireEvent.pointerUp(document, { clientX: 100, clientY: 5 });
    onSeek.mockClear();
    fireEvent.pointerMove(document, { clientX: 400, clientY: 5 });
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('puts the playhead back where it was on Escape', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 5 });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onSeek).toHaveBeenLastCalledWith(250);
    onSeek.mockClear();
    fireEvent.pointerMove(document, { clientX: 400, clientY: 5 });
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('stops scrubbing after pointercancel', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0 });
    fireEvent.pointerCancel(document, {});
    onSeek.mockClear();
    fireEvent.pointerMove(document, { clientX: 400, clientY: 5 });
    expect(onSeek).not.toHaveBeenCalled();
  });

  it('clamps a scrub past the end of the window', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 900, clientY: 5, button: 0 });
    expect(onSeek).toHaveBeenCalledWith(1000);
  });

  // PROXY ASSERTION. jsdom's setPointerCapture records the call and has no other
  // consequence, so a test asserting the drag still works would pass either way.
  // What actually breaks in a browser is capture killing the click on non-native
  // children, which jsdom cannot show. Asserting the call never happens is the
  // check that can fail on this side of the boundary. A press on the bare ruler has no
  // child to click, and captures.
  it('never captures a pointer pressed on what the ruler draws', () => {
    const capture = vi.fn();
    Element.prototype.setPointerCapture = capture;
    render(<TimeRuler {...props} />);
    fireEvent.pointerDown(ruler().firstElementChild!, { clientX: 100, clientY: 5, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 5 });
    fireEvent.pointerUp(document, { clientX: 300, clientY: 5 });
    expect(capture).not.toHaveBeenCalled();
  });

  it('zooms in on a wheel with ctrl held', () => {
    const onWindowChange = vi.fn();
    render(<TimeRuler {...props} onWindowChange={onWindowChange} />);
    fireEvent.wheel(ruler(), { deltaY: -100, ctrlKey: true, clientX: 250 });
    const next = onWindowChange.mock.calls[0][0];
    expect(next.to - next.from).toBeLessThan(1000);
  });

  it('pans on a plain wheel', () => {
    const onWindowChange = vi.fn();
    render(<TimeRuler {...props} window={{ from: 200, to: 700 }} onWindowChange={onWindowChange} />);
    fireEvent.wheel(ruler(), { deltaY: 100, clientX: 250 });
    const next = onWindowChange.mock.calls[0][0];
    expect(next.to - next.from).toBeCloseTo(500, 6);
    expect(next.from).not.toBe(200);
  });

  it('reads a line-mode wheel in lines, as far as the same travel in px', () => {
    const lines = vi.fn();
    const px = vi.fn();
    const { unmount } = render(<TimeRuler {...props} window={{ from: 200, to: 700 }} onWindowChange={lines} />);
    fireEvent.wheel(ruler(), { deltaY: 3, deltaMode: 1, clientX: 250 });
    unmount();
    render(<TimeRuler {...props} window={{ from: 200, to: 700 }} onWindowChange={px} />);
    fireEvent.wheel(ruler(), { deltaY: 48, clientX: 250 });
    expect(lines.mock.calls[0][0].from).toBeCloseTo(px.mock.calls[0][0].from, 6);
  });

  it('zooms as far for a line-mode ctrl+wheel as for the same travel in px', () => {
    const lines = vi.fn();
    const px = vi.fn();
    const { unmount } = render(<TimeRuler {...props} onWindowChange={lines} />);
    fireEvent.wheel(ruler(), { deltaY: -3, deltaMode: 1, ctrlKey: true, clientX: 250 });
    unmount();
    render(<TimeRuler {...props} onWindowChange={px} />);
    fireEvent.wheel(ruler(), { deltaY: -48, ctrlKey: true, clientX: 250 });
    const span = (w: { from: number; to: number }) => w.to - w.from;
    expect(span(lines.mock.calls[0][0])).toBeCloseTo(span(px.mock.calls[0][0]), 6);
  });
});

describe('TimeRuler pointer session', () => {
  it('ends a scrub released outside the ruler', () => {
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0, buttons: 1 });
    fireEvent.pointerUp(outside, { clientX: 900, clientY: 900, bubbles: true });
    onSeek.mockClear();
    fireEvent.pointerMove(document, { clientX: 400, clientY: 5, buttons: 1 });
    expect(onSeek).not.toHaveBeenCalled();
    outside.remove();
  });

  // Chrome releases capture a beat before it delivers pointerup, so ending the
  // scrub on `lostpointercapture` throws away a release already dispatched. The
  // other half of the rule — a detached origin does cancel — belongs to
  // pointerSession.test.ts, which owns it without React in the way.
  it('keeps scrubbing when the ruler loses capture but stays mounted', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0, buttons: 1 });
    fireEvent(ruler(), new PointerEvent('lostpointercapture', { pointerId: 0, bubbles: true }));
    onSeek.mockClear();
    fireEvent.pointerMove(document, { clientX: 400, clientY: 5, buttons: 1 });
    expect(onSeek).toHaveBeenCalledTimes(1);
  });

  it('treats a move with no button held as the release it missed', () => {
    const onSeek = vi.fn();
    render(<TimeRuler {...props} onSeek={onSeek} />);
    fireEvent.pointerDown(ruler(), { clientX: 100, clientY: 5, button: 0, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 5, buttons: 1 });
    expect(onSeek).toHaveBeenLastCalledWith(600);
    onSeek.mockClear();
    fireEvent.pointerMove(document, { clientX: 400, clientY: 5, buttons: 0 });
    fireEvent.pointerMove(document, { clientX: 450, clientY: 5, buttons: 1 });
    expect(onSeek).not.toHaveBeenCalled();
  });
});

it("writes its tick labels in the number fields' locale", () => {
  const { unmount } = render(<I18nProvider locale="de-DE"><TimeRuler {...props} window={{ from: 0, to: 2000 }} bounds={{ from: 0, to: 2000 }} /></I18nProvider>);
  expect(tickLabels()).toContain('1,50s');
  unmount();
  render(<I18nProvider locale="de-DE"><TimeRuler {...props} window={{ from: 0, to: 1 }} /></I18nProvider>);
  expect(tickLabels().some((l) => /^0,\d+ms$/.test(l ?? ''))).toBe(true);
});
