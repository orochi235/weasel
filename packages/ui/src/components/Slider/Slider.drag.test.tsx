import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Slider } from './Slider';
import { stubRect } from './testing/stubRect';
import { logScale } from '@weasel-js/scale';

describe('Slider single-thumb drag', () => {
  it('drags a thumb and emits onInput continuously and onChange on pointerup', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const { container } = render(
      <Slider
        min={0}
        max={1}
        step={0.01}
        thumbs={[{ value: 0.5 }]}
        onInput={onInput}
        onChange={onChange}
      />,
    );
    const thumb = container.querySelector('[role="slider"]') as HTMLElement;
    const trackEl = thumb.parentElement!;
    stubRect(trackEl, { left: 0, width: 200 });

    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 150, clientY: 12, pointerId: 1 });
    expect(onInput).toHaveBeenCalled();
    const lastCallArgs = onInput.mock.calls[onInput.mock.calls.length - 1][0];
    expect(lastCallArgs[0].value).toBeCloseTo(0.75, 2);
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.pointerUp(document, { clientX: 150, clientY: 12, pointerId: 1 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][0].value).toBeCloseTo(0.75, 2);
  });

  it('clamps drag to min/max', () => {
    const onInput = vi.fn();
    const { container } = render(
      <Slider min={0} max={1} step={0.01} thumbs={[{ value: 0.5 }]} onInput={onInput} />,
    );
    const thumb = container.querySelector('[role="slider"]') as HTMLElement;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });

    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: -50, clientY: 12, pointerId: 1 });
    expect(onInput.mock.calls[onInput.mock.calls.length - 1][0][0].value).toBe(0);

    fireEvent.pointerMove(document, { clientX: 9999, clientY: 12, pointerId: 1 });
    expect(onInput.mock.calls[onInput.mock.calls.length - 1][0][0].value).toBe(1);
    fireEvent.pointerUp(document, { pointerId: 1 });
  });

  it('snaps drag to step', () => {
    const onInput = vi.fn();
    const { container } = render(
      <Slider min={0} max={10} step={1} thumbs={[{ value: 5 }]} onInput={onInput} />,
    );
    const thumb = container.querySelector('[role="slider"]') as HTMLElement;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });

    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 137, clientY: 12, pointerId: 1 }); // ~6.85 → snap to 7
    expect(onInput.mock.calls[onInput.mock.calls.length - 1][0][0].value).toBe(7);
    fireEvent.pointerUp(document, { pointerId: 1 });
  });
});

describe('Slider drag teardown', () => {
  it('pointercancel ends the drag — later moves do not keep dragging the thumb', () => {
    const onInput = vi.fn();
    const { container } = render(
      <Slider min={0} max={1} thumbs={[{ value: 0.5 }]} onInput={onInput} />,
    );
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 12, pointerId: 1 });
    expect(onInput).toHaveBeenCalledTimes(1);
    fireEvent.pointerCancel(document, { pointerId: 1 });
    // The cancel puts the preview back where the drag began.
    expect(onInput).toHaveBeenCalledTimes(2);
    expect(onInput.mock.calls[1][0][0].value).toBe(0.5);
    fireEvent.pointerMove(document, { clientX: 180, clientY: 12, pointerId: 1 });
    expect(onInput).toHaveBeenCalledTimes(2);
  });

  it('unmounting mid-drag ends the drag without committing it', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const { container, unmount } = render(
      <Slider min={0} max={1} thumbs={[{ value: 0.5 }]} onInput={onInput} onChange={onChange} />,
    );
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 12, pointerId: 1 });
    expect(onInput).toHaveBeenCalledTimes(1);
    unmount();
    fireEvent.pointerMove(document, { clientX: 160, clientY: 12, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 160, clientY: 12, pointerId: 1 });
    expect(onInput).toHaveBeenCalledTimes(2);
    expect(onInput.mock.calls[1][0][0].value).toBe(0.5);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a press focuses the thumb so the arrow keys reach it', () => {
    const { container } = render(
      <Slider min={0} max={1} thumbs={[{ value: 0.5 }]} onInput={() => {}} />,
    );
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    expect(document.activeElement).toBe(thumb);
    fireEvent.pointerUp(document, { pointerId: 1 });
  });
});

describe('Slider grab offset', () => {
  it('moves a thumb pressed off its center by the distance the pointer moves, not to the pointer', () => {
    const onInput = vi.fn();
    const { container } = render(<Slider min={0} max={100} thumbs={[{ value: 50 }]} onInput={onInput} />);
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 110, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 112, clientY: 12, pointerId: 1 });
    expect(onInput.mock.calls.at(-1)![0][0].value).toBeCloseTo(51, 5);
  });

  /** A thumb at `value` on a 200px rail over 0..100, pressed at `x` and moved through `moves`: the value after each. */
  function grabbed(value: number, x: number, moves: number[], dir: 'ltr' | 'rtl' = 'ltr'): number[] {
    const onInput = vi.fn();
    const { container, unmount } = render(<div dir={dir}><Slider min={0} max={100} thumbs={[{ value }]} onInput={onInput} /></div>);
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: x, clientY: 12, pointerId: 1, button: 0 });
    const seen = moves.map((to) => {
      fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 });
      return onInput.mock.calls.at(-1)?.[0][0].value as number;
    });
    fireEvent.pointerUp(document, { clientX: moves.at(-1), clientY: 12, pointerId: 1 });
    unmount();
    return seen;
  }

  it('keeps the offset of a press on the outside half of an end thumb, so the thumb follows the pointer inward at once', () => {
    const [a, b] = grabbed(0, -5, [-1, 10]);
    expect(a).toBeCloseTo(2, 5);
    expect(b).toBeCloseTo(7.5, 5);
  });

  it('reaches the track end from an off-center grab once the pointer has gone the offset past it', () => {
    const [a, b] = grabbed(50, 94, [0, -6]);
    expect(a).toBeCloseTo(3, 5);
    expect(b).toBeCloseTo(0, 5);
  });

  it('keeps the offset of a grab past the end of a right-to-left track', () => {
    // Values run from the right end: 0 sits at x = 200.
    const [a, b] = grabbed(0, 205, [201, 190], 'rtl');
    expect(a).toBeCloseTo(2, 5);
    expect(b).toBeCloseTo(7.5, 5);
  });
});

describe('Slider allowShiftAll', () => {
  it('shift-drag moves all thumbs by the same delta clamped to [min, max]', () => {
    const onInput = vi.fn();
    const { container } = render(
      <Slider
        min={0}
        max={1}
        step={0.01}
        thumbs={[{ value: 0.2 }, { value: 0.5 }, { value: 0.8 }]}
        onInput={onInput}
        allowShiftAll
      />,
    );
    const thumbs = container.querySelectorAll<HTMLElement>('[role="slider"]');
    stubRect(thumbs[1].parentElement!, { left: 0, width: 200 });

    // Pointer starts at thumb[1]'s center (x=100, value=0.5). Drag right by +30 px → +0.15 delta.
    fireEvent.pointerDown(thumbs[1], { clientX: 100, clientY: 12, pointerId: 1, button: 0, shiftKey: true });
    fireEvent.pointerMove(document, { clientX: 130, clientY: 12, pointerId: 1, shiftKey: true });
    const after = onInput.mock.calls[onInput.mock.calls.length - 1][0];
    expect(after[0].value).toBeCloseTo(0.35, 2);
    expect(after[1].value).toBeCloseTo(0.65, 2);
    expect(after[2].value).toBeCloseTo(0.95, 2);
    fireEvent.pointerUp(document, { pointerId: 1, shiftKey: true });
  });

  it('clamps the shift-drag delta so no thumb crosses max', () => {
    const onInput = vi.fn();
    const { container } = render(
      <Slider
        min={0}
        max={1}
        step={0.01}
        thumbs={[{ value: 0.2 }, { value: 0.5 }, { value: 0.9 }]}
        onInput={onInput}
        allowShiftAll
      />,
    );
    const thumbs = container.querySelectorAll<HTMLElement>('[role="slider"]');
    stubRect(thumbs[2].parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumbs[2], { clientX: 180, clientY: 12, pointerId: 1, button: 0, shiftKey: true });
    fireEvent.pointerMove(document, { clientX: 240, clientY: 12, pointerId: 1, shiftKey: true });
    // Requested delta = +0.30 px-fraction, but max delta = 1 − 0.9 = 0.1.
    const after = onInput.mock.calls[onInput.mock.calls.length - 1][0];
    expect(after[0].value).toBeCloseTo(0.3, 2);
    expect(after[1].value).toBeCloseTo(0.6, 2);
    expect(after[2].value).toBeCloseTo(1.0, 2);
    fireEvent.pointerUp(document, { pointerId: 1, shiftKey: true });
  });
});

describe('Slider allowShiftAll snapping', () => {
  const shiftDrag = (props: Partial<Parameters<typeof Slider>[0]>, toX: number) => {
    const onChange = vi.fn();
    const { container } = render(<Slider min={0} max={100} allowShiftAll thumbs={[{ value: 25 }, { value: 75 }]} onInput={() => {}} onChange={onChange} {...props} />);
    const thumbs = container.querySelectorAll<HTMLElement>('[role="slider"]');
    stubRect(thumbs[0].parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumbs[0], { clientX: 50, clientY: 12, pointerId: 1, button: 0, shiftKey: true });
    fireEvent.pointerMove(document, { clientX: toX, clientY: 12, pointerId: 1, shiftKey: true });
    fireEvent.pointerUp(document, { clientX: toX, clientY: 12, pointerId: 1, shiftKey: true });
    return onChange.mock.calls.at(-1)?.[0].map((t: { value: number }) => t.value);
  };
  const preview = (props: Partial<Parameters<typeof Slider>[0]>, toX: number) => {
    const onInput = vi.fn();
    const { container } = render(<Slider min={0} max={100} allowShiftAll thumbs={[{ value: 25 }, { value: 75 }]} onInput={onInput} {...props} />);
    const thumbs = container.querySelectorAll<HTMLElement>('[role="slider"]');
    stubRect(thumbs[0].parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumbs[0], { clientX: 50, clientY: 12, pointerId: 1, button: 0, shiftKey: true });
    fireEvent.pointerMove(document, { clientX: toX, clientY: 12, pointerId: 1, shiftKey: true });
    return onInput.mock.calls.at(-1)?.[0].map((t: { value: number }) => t.value);
  };

  it('moves every thumb the same number of strict stops', () => {
    const strict = { snap: 'strict' as const, stops: [0, 25, 50, 75, 100] };
    expect(shiftDrag(strict, 56)).toBeUndefined();
    expect(shiftDrag(strict, 92)).toEqual([50, 100]);
  });

  it('brings no two ordered thumbs onto one strict stop', () => {
    const between = { snap: 'strict' as const, stops: [0, 50, 100], thumbs: [{ value: 40 }, { value: 60 }] };
    expect(shiftDrag({ ...between, constraint: 'ordered' }, 150)).toBeUndefined();
    expect(shiftDrag(between, 150)).toEqual([100, 100]);
  });

  it('lands every thumb on the step grid under a scale', () => {
    const values = shiftDrag({ min: 1, max: 1000, step: 1, scale: logScale, thumbs: [{ value: 10 }, { value: 100 }] }, 57);
    expect(values).toHaveLength(2);
    for (const v of values) expect(Number.isInteger(v)).toBe(true);
  });

  it('keeps every thumb on the step grid when the shift runs into an end the grid does not reach', () => {
    expect(preview({ max: 10, step: 3, thumbs: [{ value: 3 }, { value: 9 }] }, 110)).toEqual([3, 9]);
  });

  it('stops every thumb when one meets its own bounds, as at a track end', () => {
    // Thumb 0 starts at 25 (x = 50): 30px right asks for +15.
    expect(preview({ thumbs: [{ value: 25, bounds: [0, 30] }, { value: 75 }] }, 80).map((v: number) => Math.round(v * 1e6) / 1e6)).toEqual([30, 80]);
    expect(preview({ step: 5, thumbs: [{ value: 25, bounds: [0, 32] }, { value: 75 }] }, 80)).toEqual([30, 80]);
    const strict = { snap: 'strict' as const, stops: [0, 25, 50, 75, 100] };
    expect(shiftDrag({ ...strict, thumbs: [{ value: 25, bounds: [0, 30] }, { value: 50 }] }, 100)).toBeUndefined();
  });

  it('lands a thumb that started off the step grid back on it', () => {
    expect(preview({ step: 10, thumbs: [{ value: 25 }, { value: 60 }] }, 70)).toEqual([40, 70]);
  });

  it('keeps ordered thumbs apart where the scale crowds the step grid', () => {
    const [a, b] = preview({ min: 1, max: 100, step: 1, scale: logScale, constraint: 'ordered', thumbs: [{ value: 10 }, { value: 11 }] }, -150);
    expect(b - a).toBeGreaterThanOrEqual(1);
  });
});

describe('Slider pointer session', () => {
  function dragging() {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const { container } = render(
      <Slider min={0} max={100} thumbs={[{ value: 50 }]} onInput={onInput} onChange={onChange} />,
    );
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0, buttons: 1 });
    return { thumb, onInput, onChange };
  }

  it('commits a release that lands outside the slider, where it lands along the track', () => {
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    const { onChange } = dragging();
    fireEvent.pointerMove(document, { clientX: 150, clientY: 12, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(outside, { clientX: 400, clientY: 900, pointerId: 1, bubbles: true });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][0].value).toBe(100);
    outside.remove();
  });

  it('keeps dragging when capture is lost and the thumb is still in the document', () => {
    const { thumb, onInput } = dragging();
    fireEvent.pointerMove(document, { clientX: 150, clientY: 12, pointerId: 1, buttons: 1 });
    expect(onInput).toHaveBeenCalledTimes(1);
    // Chrome releases capture a beat before it delivers pointerup, so ending
    // here throws away a release that has already been dispatched. The other
    // half of the rule — a detached origin does cancel — belongs to
    // pointerSession.test.ts, which owns it without React in the way.
    fireEvent(thumb, new PointerEvent('lostpointercapture', { pointerId: 1, bubbles: true }));
    fireEvent.pointerMove(document, { clientX: 180, clientY: 12, pointerId: 1, buttons: 1 });
    expect(onInput).toHaveBeenCalledTimes(2);
  });

  it('treats a move with no button held as the release it missed, at the point of that move', () => {
    const { onInput, onChange } = dragging();
    fireEvent.pointerMove(document, { clientX: 150, clientY: 12, pointerId: 1, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 180, clientY: 12, pointerId: 1, buttons: 0 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onInput).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[0][0][0].value).toBeCloseTo(90, 5);
  });

  it('ends a shift-all drag on the release it missed', () => {
    const onChange = vi.fn();
    const { container } = render(
      <Slider min={0} max={100} thumbs={[{ value: 20 }, { value: 60 }]} allowShiftAll onInput={() => {}} onChange={onChange} />,
    );
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0, buttons: 1, shiftKey: true });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 12, pointerId: 1, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 140, clientY: 12, pointerId: 1, buttons: 0 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].map((t: { value: number }) => t.value)).toEqual([40, 80]);
  });
});

// PROXY ASSERTION — see Ruler.test.tsx for why this is asserted rather than the
// browser behaviour it stands in for. A custom thumb shape may render
// interactive content, and capture would kill the click on it.
describe('Slider pointer capture', () => {
  it('never captures the pointer', () => {
    const capture = vi.fn();
    Element.prototype.setPointerCapture = capture;
    const { container } = render(
      <Slider min={0} max={100} thumbs={[{ value: 50 }]} onInput={() => {}} />,
    );
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, pointerId: 1, button: 0, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 150, clientY: 12, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(document, { clientX: 150, clientY: 12, pointerId: 1 });
    expect(capture).not.toHaveBeenCalled();
  });
});

describe('Slider under two fingers', () => {
  it('leaves a thumb drag to its finger when a second finger presses the other thumb', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const { container } = render(
      <Slider
        min={0} max={1} step={0.01} thumbs={[{ value: 0.25 }, { value: 0.75 }]}
        onInput={onInput} onChange={onChange} onCancel={onCancel}
      />,
    );
    const [a, b] = Array.from(container.querySelectorAll('[role="slider"]')) as HTMLElement[];
    stubRect(a.parentElement!, { left: 0, width: 200 });

    fireEvent.pointerDown(a, { clientX: 50, clientY: 12, pointerId: 1, pointerType: 'touch', button: 0 });
    fireEvent.pointerDown(b, { clientX: 150, clientY: 12, pointerId: 2, pointerType: 'touch', button: 0 });
    fireEvent.pointerMove(document, { clientX: 80, clientY: 12, pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerUp(document, { clientX: 80, clientY: 12, pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerUp(document, { clientX: 150, clientY: 12, pointerId: 2, pointerType: 'touch' });

    expect(onCancel).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][0].value).toBeCloseTo(0.4, 2);
    expect(onChange.mock.calls[0][0][1].value).toBeCloseTo(0.75, 2);
  });
});
