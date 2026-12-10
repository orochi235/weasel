import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { arcShape, lineShape, trackRun } from '@weasel-js/geom';
import { Along } from '../Along';
import alongStyles from '../Along/Along.module.css';
import { Jog } from './Jog';

const props = {
  index: 2,
  count: 24,
  playing: false,
  onPlayingChange: () => {},
  onStep: () => {},
};

describe('Jog', () => {
  it('shows play while stopped and pause while running', () => {
    const { rerender } = renderWithIcons(<Jog {...props} />);
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    rerender(<Jog {...props} playing />);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('keeps Pause pressable while playing over fewer than two steps', () => {
    const onPlayingChange = vi.fn();
    renderWithIcons(<Jog {...props} index={0} count={1} playing onPlayingChange={onPlayingChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(onPlayingChange).toHaveBeenCalledWith(false);
  });

  it('will not start playing over fewer than two steps', () => {
    renderWithIcons(<Jog {...props} index={0} count={1} />);
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  });

  it('draws a caption of 0', () => {
    renderWithIcons(<Jog {...props} caption={0} />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it.each([['true', true], ['an empty list', []]])('draws no caption for %s', (_, caption) => {
    const { container } = renderWithIcons(<Jog {...props} caption={caption} />);
    expect(container.querySelector('[dir="auto"]')).toBeNull();
  });

  it('steps back and forward by one', () => {
    const onStep = vi.fn();
    renderWithIcons(<Jog {...props} onStep={onStep} />);
    fireEvent.click(screen.getByRole('button', { name: 'Previous step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(onStep.mock.calls).toEqual([[-1], [1]]);
  });

  it('names the steps after the unit it was given', () => {
    renderWithIcons(<Jog {...props} unit="Beat" onSeek={() => {}} />);
    expect(screen.getByRole('button', { name: 'Previous beat' })).toBeInTheDocument();
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Beat 3 of 24');
  });

  it('stops you stepping off either end', () => {
    const { rerender } = renderWithIcons(<Jog {...props} index={0} />);
    expect(screen.getByRole('button', { name: 'Previous step' })).toBeDisabled();
    rerender(<Jog {...props} index={23} />);
    expect(screen.getByRole('button', { name: 'Next step' })).toBeDisabled();
  });

  it('has nothing to play with fewer than two steps', () => {
    renderWithIcons(<Jog {...props} index={0} count={1} />);
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  });

  it('draws a scrubber only when something can take the scrub', () => {
    const { rerender } = renderWithIcons(<Jog {...props} />);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    rerender(<Jog {...props} onSeek={() => {}} />);
    expect(screen.getByRole('slider')).toBeInTheDocument();
  });

  it('pads the readout to the widest it can get, so the row cannot shift', () => {
    renderWithIcons(<Jog {...props} index={2} count={120} />);
    // Two figure spaces: `3` in a column three digits wide.
    // U+2007 matches `\s`, so every whitespace-normalizing matcher collapses the padding
    // away. Read it off `textContent` instead.
    expect(screen.getByTestId('jog-readout').textContent).toBe('\u2007\u20073/120');
  });

  it('reads 0/0 for an empty sequence, and draws no scrubber for it', () => {
    renderWithIcons(<Jog {...props} index={0} count={0} onSeek={() => {}} />);
    expect(screen.getByTestId('jog-readout').textContent).toBe('0/0');
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });

  it('holds an out-of-range index at the end rather than reporting past it', () => {
    renderWithIcons(<Jog {...props} index={99} count={24} onSeek={() => {}} />);
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Step 24 of 24');
  });

});

describe('Jog along a curve', () => {
  // jsdom lays nothing out: an Along is 200 by 200 untransformed and every other element 40 wide; every box is 200 by
  // 200 at (0, 0).
  const realRect = Element.prototype.getBoundingClientRect;
  const realOffset = ['offsetWidth', 'offsetHeight'].map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)!] as const);
  const isAlong = (el: HTMLElement) => el.classList.contains(alongStyles.along!);
  beforeAll(() => {
    Element.prototype.getBoundingClientRect = function box() {
      return { x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200, toJSON: () => {} } as DOMRect;
    };
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get(this: HTMLElement) { return isAlong(this) ? 200 : 40; } });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get(this: HTMLElement) { return isAlong(this) ? 200 : 0; } });
  });
  afterAll(() => {
    Element.prototype.getBoundingClientRect = realRect;
    for (const [k, d] of realOffset) Object.defineProperty(HTMLElement.prototype, k, d);
  });

  const shape = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 270, end: 90 });
  const placed = (el: Element) => {
    const style = (el as HTMLElement).style;
    return { x: Number.parseFloat(style.getPropertyValue('--at-x')), y: Number.parseFloat(style.getPropertyValue('--at-y')), angle: Number.parseFloat(style.getPropertyValue('--at-angle')) };
  };
  const partOf = (el: Element) => el.closest('[data-jog-part]')!;

  it('lays its buttons and readout along the shape, in reading order, each tipped to it', () => {
    renderWithIcons(<Along shape={shape}><Jog {...props} /></Along>);
    const [prev, play, next, readout] = [
      screen.getByRole('button', { name: 'Previous step' }),
      screen.getByRole('button', { name: 'Play' }),
      screen.getByRole('button', { name: 'Next step' }),
      screen.getByTestId('jog-readout'),
    ].map((el) => placed(partOf(el)));
    // Four parts 40 long, centered on the run: jsdom reads no stylesheet, so no gap.
    const run = trackRun(shape);
    const want = [20, 60, 100, 140].map((d) => run.at(((run.length - 160) / 2 + d) / run.length));
    [prev, play, next, readout].forEach((got, i) => {
      expect(got!.x).toBeCloseTo(want[i]!.point.x);
      expect(got!.y).toBeCloseTo(want[i]!.point.y);
      expect(got!.angle).toBeCloseTo(want[i]!.angle);
    });
  });

  it('bends its scrubber along the stretch of the run between the buttons and the readout', () => {
    renderWithIcons(
      <Along arc={{ start: 270, end: 90 }}>
        <Jog {...props} onSeek={() => {}} />
      </Along>,
    );
    const curved = screen.getByRole('slider').closest('[data-shape]')!;
    expect(curved).toHaveAttribute('data-shape', 'arc');
    // The scrubber starts where the Next button ends.
    const run = trackRun(arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 270, end: 90 }));
    const next = placed(partOf(screen.getByRole('button', { name: 'Next step' })));
    const band = curved.querySelector('path')!.getAttribute('d')!;
    const start = band.match(/^M (\S+) (\S+)/)!.slice(1).map(Number);
    const want = run.at((3 * 40) / run.length).point;
    expect(start[0]).toBeCloseTo(want.x, 2);
    expect(start[1]).toBeCloseTo(want.y, 2);
    expect(next.x).toBeLessThan(want.x);
  });

  it('runs its scrubber in reading order on a bottom rim, from its left end', () => {
    renderWithIcons(
      <Along arc={{ start: 90, end: 270 }}>
        <Jog {...props} onSeek={() => {}} />
      </Along>,
    );
    const curved = screen.getByRole('slider').closest('[data-shape]')!;
    const d = curved.querySelector('path')!.getAttribute('d')!.split(/[\s,]+/).filter((t) => /^-?[\d.]/.test(t)).map(Number);
    const [startX, endX] = [d[0]!, d[d.length - 2]!];
    expect(startX).toBeLessThan(endX);
  });

  it('lays the parts past a curve too short for them straight along its ends, none on another', () => {
    // An arc 20 long: radius 10 swept 360 / π degrees.
    const short = arcShape({ center: { x: 100, y: 100 }, radius: 10, start: 0, end: 360 / Math.PI });
    renderWithIcons(<Along shape={short}><Jog {...props} onSeek={() => {}} /></Along>);
    const spots = ['Previous step', 'Play', 'Next step'].map((name) => placed(partOf(screen.getByRole('button', { name }))));
    for (let i = 1; i < spots.length; i++) {
      expect(Math.hypot(spots[i]!.x - spots[i - 1]!.x, spots[i]!.y - spots[i - 1]!.y)).toBeGreaterThan(39);
    }
  });

  it('keeps its scrubber 80 long on a curve too short for it, straight on past the end it overruns', () => {
    // An arc 30 long: radius 10 swept 540 / π degrees. Its parts take 240, so the scrubber has only 15 on the arc.
    const short = arcShape({ center: { x: 100, y: 100 }, radius: 10, start: 0, end: 540 / Math.PI });
    renderWithIcons(<Along shape={short}><Jog {...props} onSeek={() => {}} /></Along>);
    const curved = screen.getByRole('slider').closest('[data-shape]')!;
    expect(curved).toHaveAttribute('data-shape', 'line');
    const [x1, y1, x2, y2] = curved.querySelector('path')!.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number);
    expect(Math.hypot(x2! - x1!, y2! - y1!)).toBeCloseTo(80, 3);
  });

  it('stays a straight row on a line', () => {
    renderWithIcons(<Along shape={lineShape({ x: 0, y: 0 }, { x: 200, y: 0 })}><Jog {...props} onSeek={() => {}} /></Along>);
    expect(screen.getByRole('slider').closest('[data-shape]')).toBeNull();
    expect(screen.getByTestId('jog-readout').closest('[data-jog-part]')).toBeNull();
  });
});
