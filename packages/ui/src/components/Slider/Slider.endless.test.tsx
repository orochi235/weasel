import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Slider } from './Slider';
import { withInfinity, unit } from '@weasel-js/quantity';
import { stubRect } from './testing/stubRect';
import { logScale } from '@weasel-js/scale';

describe('a drag at an endless end the step grid misses', () => {
  // -10..107 across 234px: the range is 0..97 on a step of 10, with a stop for infinity a step past each end.
  const px = (v: number) => (v + 10) * 2;
  function dragged(kind: 'thumb' | 'all' | 'region', from: number[], by: number): number[] {
    const onInput = vi.fn();
    const { container, unmount } = render(
      <Slider min={0} max={97} step={10} endless="both" allowShiftAll regionDrag renderRegion={() => null} thumbs={from.map((value) => ({ value }))} onInput={onInput} />,
    );
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 234 });
    const low = by < 0;
    const [target, at] = kind === 'region'
      ? [container.querySelector('[data-slider-region="1"]')!, px(35)] as const
      : [container.querySelectorAll('[role="slider"]')[low ? 0 : 1]!, px(from[low ? 0 : 1]!)] as const;
    fireEvent.pointerDown(target, { clientX: at, clientY: 12, button: 0, shiftKey: kind === 'all' });
    fireEvent.pointerMove(document, { clientX: at + by * 2, clientY: 12, shiftKey: kind === 'all' });
    fireEvent.pointerUp(document, { clientX: at + by * 2, clientY: 12 });
    const values = onInput.mock.calls.at(-1)![0].map((t: { value: number }) => Math.round(t.value * 1e6) / 1e6);
    unmount();
    return values;
  }
  // Just inside the end, on it, past it but nearer it than the stop, and nearer the stop.
  const HIGH = { from: [40, 90], by: [6, 7, 9, 13] };
  const LOW = { from: [10, 60], by: [-9, -10, -13, -16] };

  it.each([
    ['thumb', 'high', HIGH, [[40, 97], [40, 97], [40, 97], [40, Infinity]]],
    ['thumb', 'low', LOW, [[0, 60], [0, 60], [0, 60], [-Infinity, 60]]],
    ['all', 'high', HIGH, [[50, 97], [50, 97], [50, 97], [50, Infinity]]],
    ['all', 'low', LOW, [[0, 50], [0, 50], [0, 50], [-Infinity, 40]]],
    ['region', 'high', HIGH, [[47, 97], [47, 97], [47, 97], [57, Infinity]]],
    ['region', 'low', LOW, [[0, 50], [0, 50], [0, 50], [-Infinity, 40]]],
  ] as const)('lands on the end until it is nearer the infinity stop: %s, %s end', (kind, _, { from, by }, expected) => {
    expect(by.map((d) => dragged(kind, from, d))).toEqual(expected);
  });

  it('pulls no region thumb inside the range onto the infinity stop', () => {
    const onInput = vi.fn();
    const { container } = render(
      <Slider min={0} max={100} endless="max" stops={[0]} regionDrag renderRegion={() => null} thumbs={[{ value: 20 }, { value: 50 }]} onInput={onInput} />,
    );
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 105 });
    fireEvent.pointerDown(container.querySelector('[data-slider-region="1"]')!, { clientX: 35, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 84, clientY: 12 });
    expect(onInput.mock.calls.at(-1)![0][1].value).toBeCloseTo(99, 6);
  });
});

describe('Slider endless', () => {
  it('sits a thumb given Infinity at a stop one step past the range, and reads the display’s word', () => {
    const { getByRole, container } = render(
      <Slider min={0} max={5000} step={50} endless="max" display={withInfinity(unit('ms'), 'never')} readoutPlacement="inline-after" thumbs={[{ value: Infinity }]} onInput={() => {}} />,
    );
    const thumb = getByRole('slider');
    expect(thumb).toHaveAttribute('aria-valuenow', '5050');
    expect(thumb).toHaveAttribute('aria-valuemax', '5050');
    expect(thumb).toHaveAttribute('aria-valuetext', 'never');
    expect(container.querySelector('[data-readout="inline"]')!.textContent).toBe('never');
  });

  it('reports Infinity at the stop and a number off it', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const { getByRole } = render(<Slider min={0} max={100} step={10} endless="max" thumbs={[{ value: 90 }]} onInput={onInput} onChange={onChange} />);
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith([{ value: 100 }]);
    fireEvent.keyDown(getByRole('slider'), { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith([{ value: Infinity }]);
    fireEvent.keyDown(getByRole('slider'), { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith([{ value: 0 }]);
  });

  it('opens the min end to -Infinity, read as −∞ by default', () => {
    const onChange = vi.fn();
    const { getByRole } = render(<Slider min={0} max={100} endless="min" readoutPlacement="inline-after" thumbs={[{ value: -Infinity }]} onInput={() => {}} onChange={onChange} />);
    expect(getByRole('slider')).toHaveAttribute('aria-valuetext', 'minus infinity');
    fireEvent.keyDown(getByRole('slider'), { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith([{ value: 100 }]);
  });

  it('leaves a drag inside the finite range there, however near the magnetic infinity stop it comes', () => {
    const onInput = vi.fn();
    const { getByRole } = render(<Slider min={0} max={100} endless="max" stops={[0, 50]} thumbs={[{ value: 50 }]} onInput={onInput} />);
    const thumb = getByRole('slider');
    stubRect(thumb.parentElement!, { left: 0, width: 100 });
    fireEvent.pointerDown(thumb, { clientX: (50 / 105) * 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: (99 / 105) * 100, clientY: 12, pointerId: 1 });
    expect(onInput.mock.calls.at(-1)![0][0].value).toBeCloseTo(99, 5);
  });

  it('adds a stop for infinity after the last of evenly spaced stops, labeled with its word', () => {
    const onChange = vi.fn();
    const { getByRole, container } = render(
      <Slider min={0} max={60} stops={[1, 5, 60]} spacing="even" snap="strict" endless="max" display={withInfinity(unit('s'), 'never')} thumbs={[{ value: 60 }]} onInput={() => {}} onChange={onChange} />,
    );
    const labels = [...container.querySelectorAll('[data-slider-stop-label]')].map(el => el.textContent);
    expect(labels).toContain('never');
    fireEvent.keyDown(getByRole('slider'), { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith([{ value: Infinity }]);
  });

  it.each(['min', 'max', 'both'] as const)('keeps the whole range linear under even spacing with one stop of its own, endless at %s', (endless) => {
    const onInput = vi.fn();
    const { getAllByRole, container } = render(
      <Slider min={0} max={100} step={10} stops={[30]} spacing="even" endless={endless} thumbs={[{ value: 0 }, { value: 50 }, { value: 100 }]} onInput={onInput} />,
    );
    const lefts = getAllByRole('slider').map((el) => parseFloat(el.style.left));
    expect(lefts[1]! - lefts[0]!).toBeGreaterThan(40);
    expect(lefts[2]! - lefts[1]!).toBeCloseTo(lefts[1]! - lefts[0]!, 2);
    expect(container.querySelectorAll('[data-slider-stop-label]')).toHaveLength(0);
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 1000 });
    fireEvent.pointerDown(getAllByRole('slider')[0]!, { clientX: lefts[0]! * 10, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: (lefts[0]! + (lefts[1]! - lefts[0]!) / 5) * 10, clientY: 12 });
    expect(onInput.mock.calls.at(-1)![0][0].value).toBeCloseTo(10, 6);
  });

  it('steps a stepless thumb off the infinity stop and back onto it with the arrow keys', () => {
    const onInput = vi.fn();
    const at = (value: number) => render(<Slider min={0} max={100} endless="max" thumbs={[{ value }]} onInput={onInput} />);
    let view = at(Infinity);
    fireEvent.keyDown(view.getByRole('slider'), { key: 'ArrowLeft' });
    expect(onInput).toHaveBeenLastCalledWith([{ value: 100 }]);
    view.unmount();
    view = at(100);
    fireEvent.keyDown(view.getByRole('slider'), { key: 'ArrowRight' });
    expect(onInput).toHaveBeenLastCalledWith([{ value: Infinity }]);
    view.unmount();
    view = at(50);
    fireEvent.keyDown(view.getByRole('slider'), { key: 'ArrowRight' });
    expect(onInput).toHaveBeenLastCalledWith([{ value: 51 }]);
    view.unmount();
    view = at(95);
    fireEvent.keyDown(view.getByRole('slider'), { key: 'ArrowRight', shiftKey: true });
    expect(onInput).toHaveBeenLastCalledWith([{ value: 100 }]);
  });

  it('steps a stepless thumb off and onto the minus infinity stop', () => {
    const onInput = vi.fn();
    const at = (value: number) => render(<Slider min={0} max={100} endless="min" thumbs={[{ value }]} onInput={onInput} />);
    let view = at(-Infinity);
    fireEvent.keyDown(view.getByRole('slider'), { key: 'ArrowRight' });
    expect(onInput).toHaveBeenLastCalledWith([{ value: 0 }]);
    view.unmount();
    view = at(0);
    fireEvent.keyDown(view.getByRole('slider'), { key: 'ArrowLeft' });
    expect(onInput).toHaveBeenLastCalledWith([{ value: -Infinity }]);
  });

  it('reaches the infinity stop from the last of linearly spaced stops', () => {
    const onInput = vi.fn();
    const { getByRole } = render(
      <Slider min={0} max={100} stops={[0, 50, 100]} snap="strict" endless="max" thumbs={[{ value: 100 }]} onInput={onInput} />,
    );
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowRight' });
    expect(onInput).toHaveBeenLastCalledWith([{ value: Infinity }]);
  });

  it('hands onAddThumb the value a press stands for, and sits a returned Infinity on the end stop', () => {
    const onAddThumb = vi.fn((at: number) => ({ value: at }));
    const onChange = vi.fn();
    const { container } = render(
      <Slider min={0} max={100} step={10} endless="max" thumbs={[{ value: 10 }]} onInput={() => {}} onChange={onChange} onAddThumb={onAddThumb} />,
    );
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 220 });
    // 220px across 0..110: the press at 218 lands on the end stop at 110.
    fireEvent.pointerDown(container.querySelector('[data-slider-track]')!, { clientX: 218, clientY: 12, button: 0 });
    expect(onAddThumb).toHaveBeenCalledWith(Infinity);
    expect(onChange).toHaveBeenLastCalledWith([{ value: 10 }, { value: Infinity }]);
  });

  it('reaches the finite end by pointer when the range is not a whole number of steps', () => {
    const onInput = vi.fn();
    const { container } = render(<Slider min={0} max={100} step={30} endless="max" thumbs={[{ value: 0 }]} onInput={onInput} />);
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 260 });
    const press = (x: number) => fireEvent.pointerDown(container.querySelector('[data-slider-track]')!, { clientX: x, clientY: 12, button: 0 });
    // 260px across 0..130: 105 lies past max but nearer it than the end stop.
    press(210);
    expect(onInput).toHaveBeenLastCalledWith([{ value: 100 }]);
    fireEvent.pointerUp(document, {});
    press(256);
    expect(onInput).toHaveBeenLastCalledWith([{ value: Infinity }]);
  });

  it('opens the low end of a log track, its stop a twentieth of the track before min', () => {
    const onInput = vi.fn();
    const ui = (value: number) => <Slider min={1} max={1000} step={1} endless="min" scale={logScale} thumbs={[{ value }]} onInput={onInput} />;
    const { container, getByRole, rerender } = render(ui(-Infinity));
    expect(Number(getByRole('slider').getAttribute('aria-valuenow'))).toBeCloseTo(10 ** -0.15, 6);
    // A press that picks the thumb's own value sends nothing, so the presses start from a thumb elsewhere.
    rerender(ui(500));
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 210 });
    fireEvent.pointerDown(container.querySelector('[data-slider-track]')!, { clientX: 1, clientY: 12, button: 0 });
    expect(onInput).toHaveBeenLastCalledWith([{ value: -Infinity }]);
    fireEvent.pointerUp(document, {});
    fireEvent.pointerDown(container.querySelector('[data-slider-track]')!, { clientX: 9, clientY: 12, button: 0 });
    expect(onInput).toHaveBeenLastCalledWith([{ value: 1 }]);
  });

  it.each(['min', 'max', 'both'] as const)('renders a log track whose finite range collapsed, endless %s, its infinity stop distinct and reachable', endless => {
    const onInput = vi.fn();
    const { getByRole } = render(<Slider min={0.1} max={0.1} endless={endless} scale={logScale} thumbs={[{ value: 0.1 }]} onInput={onInput} />);
    const thumb = getByRole('slider');
    const [lo, hi] = ['aria-valuemin', 'aria-valuemax'].map(a => Number(thumb.getAttribute(a)));
    if (endless !== 'max') {
      expect(lo).toBeCloseTo(0.095, 9);
      fireEvent.keyDown(thumb, { key: 'Home' });
      expect(onInput).toHaveBeenLastCalledWith([{ value: -Infinity }]);
    } else expect(lo).toBe(0.1);
    if (endless !== 'min') {
      expect(hi).toBeCloseTo(0.105, 9);
      fireEvent.keyDown(thumb, { key: 'End' });
      expect(onInput).toHaveBeenLastCalledWith([{ value: Infinity }]);
    } else expect(hi).toBe(0.1);
  });
});

describe('an endless slider shows its callbacks the values the consumer gave', () => {
  const tracks = [
    ['linear', { min: 0, max: 100, step: 10 }],
    ['log', { min: 1, max: 1000, scale: logScale }],
  ] as const;

  it.each(tracks)('hands a %s bounds function the other thumb at Infinity, and its reach and keys follow', (_, track) => {
    const seen: number[] = [];
    const bounds = ({ thumbs }: { thumbs: readonly { value: number }[] }): [number, number] => {
      seen.push(thumbs[1]!.value);
      return thumbs[1]!.value === Infinity ? [track.min, track.max] : [track.min, 60];
    };
    const onInput = vi.fn();
    const ui = (other: number) => <Slider {...track} endless="max" thumbs={[{ value: 50, bounds }, { value: other }]} onInput={onInput} />;
    const { getAllByRole, rerender } = render(ui(Infinity));
    const first = () => getAllByRole('slider')[0]!;
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every(v => v === Infinity)).toBe(true);
    expect(Number(first().getAttribute('aria-valuemax'))).toBe(track.max);
    fireEvent.keyDown(first(), { key: 'End' });
    expect(onInput.mock.calls.at(-1)![0][0].value).toBe(track.max);
    rerender(ui(80));
    expect(Number(first().getAttribute('aria-valuemax'))).toBe(60);
  });

  it.each([...tracks.map(([name, t]) => [name, t, 'min'] as const), ...tracks.map(([name, t]) => [name, t, 'max'] as const)])(
    'gives a %s track painter a place for the endless %s end',
    (_, track, end) => {
      const places: number[] = [];
      const value = end === 'min' ? -Infinity : Infinity;
      render(
        <Slider {...track} endless={end} thumbs={[{ value }]} onInput={() => {}}
          renderTrack={(ctx) => { places.push(ctx.valueToFraction(value), ctx.valueToFraction(track.min), ctx.valueToFraction(track.max)); return null; }} />,
      );
      const [at, lo, hi] = places.slice(-3);
      expect(at).toBe(end === 'min' ? 0 : 1);
      expect(end === 'min' ? lo! : hi!).toBeGreaterThan(0);
      expect(end === 'min' ? lo! : hi!).toBeLessThan(1);
    },
  );

  it.each([
    ['linear', { min: 0, max: 100, stops: [0, 50, 100] }],
    ['log', { min: 1, max: 1000, scale: logScale, stops: [1, 10, 100, 1000] }],
  ] as const)('holds a strict %s key step that asks for -Infinity to the stops in its bounds', (_, track) => {
    const onInput = vi.fn();
    const { getByRole } = render(
      <Slider {...track} snap="strict" endless="min" thumbs={[{ value: track.min, bounds: [track.min, track.max] }]} keyStep={() => -Infinity} onInput={onInput} />,
    );
    fireEvent.keyDown(getByRole('slider'), { key: 'ArrowLeft' });
    expect(onInput).not.toHaveBeenCalled();
  });

  it.each(tracks)('lets a %s key step jump from one infinity stop to the other', (_, track) => {
    const onInput = vi.fn();
    const { getByRole } = render(
      <Slider {...track} endless="both" thumbs={[{ value: Infinity }]} keyStep={(t, steps) => (steps < 0 ? -Infinity : t.value)} onInput={onInput} />,
    );
    fireEvent.keyDown(getByRole('slider'), { key: 'PageDown' });
    expect(onInput).toHaveBeenLastCalledWith([{ value: -Infinity }]);
  });

  it('still steps inward off an infinity stop when the key step does arithmetic on it', () => {
    const onInput = vi.fn();
    const { getByRole } = render(
      <Slider min={0} max={100} step={10} endless="both" thumbs={[{ value: Infinity }]} keyStep={(t, steps) => t.value + steps} onInput={onInput} />,
    );
    fireEvent.keyDown(getByRole('slider'), { key: 'PageDown' });
    expect(onInput).toHaveBeenLastCalledWith([{ value: 100 }]);
  });
});
