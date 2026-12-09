import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Slider } from './Slider';
import { stubRect } from './testing/stubRect';
import { logScale } from '@weasel-js/scale';

describe('Slider track click', () => {
  const renderTrackClick = (props: Partial<Parameters<typeof Slider>[0]> = {}) => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const { container } = render(
      <Slider
        min={0}
        max={100}
        thumbs={[{ value: 10 }]}
        trackClick="move-nearest"
        onInput={onInput}
        onChange={onChange}
        {...props}
      />,
    );
    const thumb = container.querySelector('[role="slider"]') as HTMLElement;
    const track = thumb.parentElement as HTMLElement;
    stubRect(track, { left: 0, width: 200 });
    return { track, thumb, onInput, onChange };
  };

  const lastValues = (fn: ReturnType<typeof vi.fn>): number[] =>
    fn.mock.calls[fn.mock.calls.length - 1][0].map((t: { value: number }) => t.value);

  it('moves a lone thumb to a track click by default', () => {
    const { track, onInput } = renderTrackClick({ trackClick: undefined });
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(lastValues(onInput)).toEqual([50]);
  });

  it('ignores a track click by default when there are several thumbs', () => {
    const { track, onInput } = renderTrackClick({ trackClick: undefined, thumbs: [{ value: 10 }, { value: 90 }] });
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(onInput).not.toHaveBeenCalled();
  });

  it('ignores a track click when told to', () => {
    const { track, onInput } = renderTrackClick({ trackClick: 'none' });
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(onInput).not.toHaveBeenCalled();
  });

  it('snaps the clicked value to the step', () => {
    const { track, onInput } = renderTrackClick({ step: 5 });
    fireEvent.pointerDown(track, { clientX: 105, clientY: 12, button: 0 });
    expect(lastValues(onInput)).toEqual([55]);
  });

  it('moves the thumb nearest on the track, not nearest in value', () => {
    // On a log track from 1 to 1000 a press at 60% reads about 63: 61 from the thumb at 2 by value, 437 from the
    // one at 500, but 0.5 of the track from the first and 0.3 from the second.
    const { track, onInput } = renderTrackClick({ min: 1, max: 1000, scale: logScale, thumbs: [{ value: 2 }, { value: 500 }] });
    fireEvent.pointerDown(track, { clientX: 120, clientY: 12, button: 0 });
    const [a, b] = lastValues(onInput);
    expect(a).toBe(2);
    expect(b).not.toBe(500);
  });

  it('focuses the thumb it moved, so the arrow keys carry on from there', () => {
    const { track, thumb } = renderTrackClick();
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(document.activeElement).toBe(thumb);
  });

  it('focuses its own thumb, not a thumb of a slider one of its regions draws', () => {
    const inner = <Slider aria-label="Inner" min={0} max={1} thumbs={[{ value: 0.5 }]} onInput={() => {}} />;
    const { getByRole } = render(
      <Slider aria-label="Outer" min={0} max={100} thumbs={[{ value: 10 }]} onInput={() => {}} renderRegion={({ index }) => (index === 0 ? inner : null)} />,
    );
    const thumb = getByRole('slider', { name: 'Outer' });
    const track = thumb.parentElement as HTMLElement;
    stubRect(track, { left: 0, width: 200 });
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(document.activeElement).toBe(thumb);
  });

  it('moves the only thumb to the clicked value', () => {
    const { track, onInput } = renderTrackClick();
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(lastValues(onInput)).toEqual([50]);
  });

  it('moves the nearest thumb, leaving the others alone', () => {
    const { track, onInput } = renderTrackClick({ thumbs: [{ value: 10 }, { value: 90 }] });
    fireEvent.pointerDown(track, { clientX: 160, clientY: 12, button: 0 });
    expect(lastValues(onInput)).toEqual([10, 80]);
  });

  it('moves the stacked thumb on the press\'s side under ordered, toward the press', () => {
    const thumbs = [{ value: 50 }, { value: 50 }];
    const above = renderTrackClick({ thumbs, constraint: 'ordered', step: 1 });
    fireEvent.pointerDown(above.track, { clientX: 160, clientY: 12, button: 0 });
    expect(lastValues(above.onInput)).toEqual([50, 80]);
    fireEvent.pointerUp(document, { clientX: 160, clientY: 12 });
    const below = renderTrackClick({ thumbs, constraint: 'ordered', step: 1 });
    fireEvent.pointerDown(below.track, { clientX: 40, clientY: 12, button: 0 });
    expect(lastValues(below.onInput)).toEqual([20, 50]);
  });

  it('lands the click on a stop', () => {
    const { track, onInput } = renderTrackClick({ stops: [0, 50, 100] });
    fireEvent.pointerDown(track, { clientX: 98, clientY: 12, button: 0 });
    expect(lastValues(onInput)).toEqual([50]);
  });

  it('commits on release, not on the press', () => {
    const { track, onInput, onChange } = renderTrackClick();
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(onInput).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, { clientX: 100, clientY: 12 });
    expect(lastValues(onChange)).toEqual([50]);
  });

  it('sends nothing for a track press that lands on the thumb\'s own value and is released there', () => {
    const onCancel = vi.fn();
    const { track, onInput, onChange } = renderTrackClick({ step: 10, onCancel });
    fireEvent.pointerDown(track, { clientX: 26, clientY: 12, button: 0, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 26, clientY: 12, pointerId: 1 });
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('drags on from where the click landed', () => {
    const { track, onInput } = renderTrackClick();
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 150, clientY: 12 });
    expect(lastValues(onInput)).toEqual([75]);
  });

  it('lets onAddThumb win over the move', () => {
    const onAddThumb = vi.fn((v: number) => ({ value: v }));
    const { track, onInput } = renderTrackClick({ onAddThumb });
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(onAddThumb).toHaveBeenCalledWith(50);
    expect(lastValues(onInput)).toEqual([10, 50]);
  });

  it('holds the moved thumb inside its bounds', () => {
    const { track, onInput } = renderTrackClick({ thumbs: [{ value: 10, bounds: [0, 30] }] });
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    expect(lastValues(onInput)).toEqual([30]);
  });
});
