import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { KitSettingsProvider } from '@weasel-js/react';
import { Slider } from './Slider';
import { logScale } from '@weasel-js/scale';
import { stubRect } from './testing/stubRect';
import type { BoundsCtx, Thumb } from './types';

const between = ({ thumbs, index }: BoundsCtx): [number, number] => [thumbs[index - 1]?.value ?? 0, thumbs[index + 1]?.value ?? 100];

function setup(extra: Partial<Parameters<typeof Slider>[0]> = {}, dragPx?: number) {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const onCancel = vi.fn();
  const thumbs: Thumb[] = [{ value: 20, bounds: between }, { value: 60, bounds: between }];
  const view = render(
    <Slider
      min={0}
      max={100}
      thumbFit="overhang"
      thumbs={thumbs}
      renderRegion={({ index, from, to }) => <span data-testid={`r${index}`}>{`${from}–${to}`}</span>}
      regionDrag
      onInput={onInput}
      onChange={onChange}
      onCancel={onCancel}
      {...extra}
    />,
    dragPx === undefined ? undefined : { wrapper: ({ children }) => <KitSettingsProvider value={{ gestures: { dragPx } }}>{children}</KitSettingsProvider> },
  );
  const rail = view.container.querySelector<HTMLElement>('[data-slider-rail]')!;
  stubRect(rail, { left: 0, width: 400 });
  const region = (i: number) => view.container.querySelector<HTMLElement>(`[data-slider-region="${i}"]`)!;
  return { ...view, onInput, onChange, onCancel, region };
}

const values = (fn: ReturnType<typeof vi.fn>, call = -1) => fn.mock.calls.at(call)![0].map((t: Thumb) => Math.round(t.value * 1e6) / 1e6);

describe('Slider regions', () => {
  it('draws one region per stretch between thumbs, ends included, each told its values', () => {
    const { region, getByTestId } = setup();
    expect(getByTestId('r0').textContent).toBe('0–20');
    expect(getByTestId('r1').textContent).toBe('20–60');
    expect(getByTestId('r2').textContent).toBe('60–100');
    expect([region(1).style.left, region(1).style.right]).toEqual(['20%', '40%']);
  });

  it('puts each region in the tab order between the thumbs either side of it', () => {
    const { container } = setup({ renderRegion: ({ index }) => <button type="button">{`region ${index}`}</button> });
    const order = [...container.querySelectorAll('button, [role="slider"]')].map((el) => el.textContent || el.getAttribute('aria-valuenow'));
    expect(order).toEqual(['region 0', '20', 'region 1', '60', 'region 2']);
  });

  it.each([
    ['free', {}],
    ['free under strict stops', { snap: 'strict' as const, stops: Array.from({ length: 21 }, (_, i) => i * 5) }],
  ])('moves a %s region past a crossed outer thumb, which holds only an ordered one', (_, extra) => {
    const thumbs = [70, 20, 40, 60].map((value) => ({ value }));
    const free = setup({ thumbs, ...extra });
    fireEvent.pointerDown(free.region(2), { clientX: 120, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 140, clientY: 12 });
    expect(values(free.onInput)).toEqual([70, 25, 45, 60]);
    free.unmount();
    const ordered = setup({ thumbs, constraint: 'ordered', ...extra });
    fireEvent.pointerDown(ordered.region(2), { clientX: 120, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 140, clientY: 12 });
    const moved = ordered.onInput.mock.calls.at(-1)?.[0].map((t: Thumb) => t.value) ?? [70, 20, 40, 60];
    expect(moved[2]).toBeLessThanOrEqual(60);
  });

  it('drags an inner region, moving both its thumbs, and commits once', () => {
    const { region, onInput, onChange } = setup();
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    expect(values(onInput)).toEqual([30, 70]);
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(values(onChange)).toEqual([30, 70]);
  });

  it('ends a region drag released where it began as a cancel, committing nothing', () => {
    const { region, onInput, onChange, onCancel } = setup();
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    fireEvent.pointerMove(document, { clientX: 160, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 160, clientY: 12 });
    expect(values(onInput)).toEqual([20, 60]);
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('stops a region where a thumb meets the track end or its bound', () => {
    const { region, onChange } = setup();
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 1000, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 1000, clientY: 12 });
    expect(values(onChange)).toEqual([60, 100]);
  });

  it('drags a region narrower than its room the whole way, its thumbs not bounding each other', () => {
    const { region, onChange } = setup({ thumbs: [{ value: 40, bounds: between }, { value: 50, bounds: between }] });
    fireEvent.pointerDown(region(1), { clientX: 180, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 380, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 380, clientY: 12 });
    expect(values(onChange)).toEqual([90, 100]);
  });

  it('reads each thumb\'s bounds with the whole list and its own index, the pair at its moved values', () => {
    const seen: [number, number][] = [];
    const capped = ({ thumbs, index }: BoundsCtx): [number, number] => {
      seen.push([thumbs.length, index]);
      return index === 1 ? [0, 70] : [0, 100];
    };
    const { region, onChange } = setup({ thumbs: [{ value: 20, bounds: capped }, { value: 60, bounds: capped }] });
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 400, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 400, clientY: 12 });
    expect(values(onChange)).toEqual([30, 70]);
    expect(new Set(seen.map(([n]) => n))).toEqual(new Set([2]));
    expect(new Set(seen.map(([, i]) => i))).toEqual(new Set([0, 1]));
  });

  it('stops a region a step short of its outer neighbors under ordered, as a thumb drag would', () => {
    const { region, onChange } = setup({ constraint: 'ordered', step: 1, thumbs: [{ value: 10 }, { value: 30 }, { value: 60 }, { value: 80 }] });
    fireEvent.pointerDown(region(2), { clientX: 180, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 0, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 0, clientY: 12 });
    expect(values(onChange)).toEqual([10, 11, 41, 80]);
    fireEvent.pointerDown(region(2), { clientX: 104, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 400, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 400, clientY: 12 });
    expect(values(onChange)).toEqual([10, 49, 79, 80]);
  });

  it('leaves a press that never passes the drag threshold as a click, and an end region where it is', () => {
    const { region, onInput, onChange } = setup();
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 161, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 161, clientY: 12 });
    fireEvent.pointerDown(region(0), { clientX: 40, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12 });
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('drags a region only past the gestures.dragPx kit setting', () => {
    const { region, onInput } = setup({}, 30);
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 180, clientY: 12 });
    expect(onInput).not.toHaveBeenCalled();
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    expect(values(onInput)).toEqual([30, 70]);
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12 });
  });

  it('does not take a region press as a track press', () => {
    const onAddThumb = vi.fn(() => ({ value: 40 }));
    const { region } = setup({ onAddThumb });
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerUp(document, { clientX: 160, clientY: 12 });
    expect(onAddThumb).not.toHaveBeenCalled();
  });

  it('leaves a press on a control a region drew to it without regionDrag, and takes a press on bare region', () => {
    const { region, onInput, container } = setup({
      thumbs: [{ value: 20 }],
      regionDrag: undefined,
      renderRegion: ({ index }) => (index === 1 ? <button type="button">go</button> : null),
    });
    fireEvent.pointerDown(container.querySelector('button')!, { clientX: 300, clientY: 12, button: 0 });
    fireEvent.pointerUp(document, { clientX: 300, clientY: 12 });
    expect(onInput).not.toHaveBeenCalled();
    fireEvent.pointerDown(region(1), { clientX: 300, clientY: 12, button: 0 });
    fireEvent.pointerUp(document, { clientX: 300, clientY: 12 });
    expect(values(onInput)).toEqual([75]);
  });

  it('does not click what a region drew at the end of a drag released over it', () => {
    const onClick = vi.fn();
    const { container, onChange } = setup({ renderRegion: ({ index }) => (index === 1 ? <button type="button" onClick={onClick}>wide</button> : null) });
    const button = container.querySelector('button')!;
    fireEvent.pointerDown(button, { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 180, clientY: 12 });
    fireEvent.pointerUp(button, { clientX: 180, clientY: 12 });
    fireEvent.click(button);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('takes no second finger: a region press during a thumb drag, nor a thumb press during a region drag', () => {
    const { container, region, onInput, onChange } = setup();
    const thumb = container.querySelectorAll<HTMLElement>('[role="slider"]')[0]!;
    fireEvent.pointerDown(thumb, { clientX: 80, clientY: 12, button: 0, pointerId: 1 });
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0, pointerId: 2 });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 12, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12, pointerId: 2 });
    fireEvent.pointerUp(document, { clientX: 100, clientY: 12, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12, pointerId: 2 });
    expect(onInput.mock.calls.map((_, i) => values(onInput, i))).toEqual([[25, 60]]);
    expect(values(onChange)).toEqual([25, 60]);
    onInput.mockClear();
    onChange.mockClear();
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0, pointerId: 3 });
    fireEvent.pointerDown(thumb, { clientX: 80, clientY: 12, button: 0, pointerId: 4 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12, pointerId: 3 });
    fireEvent.pointerMove(document, { clientX: 40, clientY: 12, pointerId: 4 });
    fireEvent.pointerUp(document, { clientX: 40, clientY: 12, pointerId: 4 });
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12, pointerId: 3 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(values(onChange)).toEqual([30, 70]);
  });

  it('moves a region by whole stops under strict snapping', () => {
    const { region, onInput, onChange } = setup({ snap: 'strict', stops: [0, 20, 40, 60, 80, 100], thumbs: [{ value: 20 }, { value: 60 }] });
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 190, clientY: 12 });
    expect(values(onInput)).toEqual([20, 60]);
    fireEvent.pointerMove(document, { clientX: 250, clientY: 12 });
    expect(values(onInput)).toEqual([40, 80]);
    fireEvent.pointerUp(document, { clientX: 250, clientY: 12 });
    expect(values(onChange)).toEqual([40, 80]);
  });

  it('moves an ordered strict region onto the stop beside its neighbor, closer than the step', () => {
    const { region, onChange } = setup({ snap: 'strict', constraint: 'ordered', step: 50, stops: [0, 20, 40, 60, 80, 100], thumbs: [{ value: 0 }, { value: 40 }, { value: 80 }] });
    fireEvent.pointerDown(region(2), { clientX: 240, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 0, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 0, clientY: 12 });
    expect(values(onChange)).toEqual([0, 20, 60]);
  });

  it('keeps the span of a region whose one end sits on a stop off the step grid', () => {
    const { region, onInput } = setup({ step: 10, stops: [47], thumbs: [{ value: 20, bounds: between }, { value: 47, bounds: between }] });
    fireEvent.pointerDown(region(1), { clientX: 120, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 144, clientY: 12 });
    expect(values(onInput)).toEqual([30, 57]);
  });

  it('lands a region drag on a magnetic stop either thumb comes near, keeping the span, and passes it by under Alt', () => {
    const { region, onInput } = setup({ stops: [50], thumbs: [{ value: 20, bounds: between }, { value: 40, bounds: between }] });
    fireEvent.pointerDown(region(1), { clientX: 120, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 156, clientY: 12 });
    expect(values(onInput)).toEqual([30, 50]);
    fireEvent.pointerMove(document, { clientX: 156, clientY: 12, altKey: true });
    expect(values(onInput)).toEqual([29, 49]);
  });

  it('moves a strict region one stop on when its stops are unevenly spaced', () => {
    const { region, onChange } = setup({ snap: 'strict', stops: [0, 50, 90, 100], thumbs: [{ value: 0 }, { value: 90 }] });
    fireEvent.pointerDown(region(1), { clientX: 180, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 320, clientY: 12 });
    fireEvent.pointerUp(document, { clientX: 320, clientY: 12 });
    expect(values(onChange)).toEqual([50, 100]);
  });

  it('keeps a region drag on the step grid', () => {
    const { region, onInput } = setup({ step: 5 });
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 171, clientY: 12 });
    expect(values(onInput)).toEqual([25, 65]);
  });

  it('reports a canceled region drag through onCancel, committing nothing', () => {
    const { region, onChange, onCancel } = setup();
    fireEvent.pointerDown(region(1), { clientX: 160, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    fireEvent.pointerCancel(document, {});
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports a canceled thumb drag that came back to its start through onCancel, committing nothing', () => {
    const { container, onInput, onChange, onCancel } = setup();
    fireEvent.pointerDown(container.querySelector('[role="slider"]')!, { clientX: 80, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 12 });
    fireEvent.pointerMove(document, { clientX: 80, clientY: 12 });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(values(onInput)).toEqual([20, 60]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports a canceled thumb drag through onCancel', () => {
    const { container, onCancel } = setup();
    fireEvent.pointerDown(container.querySelector('[role="slider"]')!, { clientX: 80, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 12 });
    fireEvent.pointerCancel(document, {});
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('Slider scale', () => {
  it('places thumbs and reads drags through a log scale', () => {
    const onInput = vi.fn();
    const { container } = render(
      <Slider min={1} max={100} scale={logScale} thumbFit="overhang" thumbs={[{ value: 10 }]} onInput={onInput} />,
    );
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    expect(thumb.style.left).toBe('50%');
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 400 });
    fireEvent.pointerDown(thumb, { clientX: 200, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 12 });
    expect(onInput.mock.calls.at(-1)![0][0].value).toBeCloseTo(Math.sqrt(1000), 6);
    fireEvent.pointerUp(document, {});
  });
});

describe('Slider stop snap', () => {
  function dragTo(x: number, init: { altKey?: boolean; stopSnapPx?: number } = {}) {
    const onInput = vi.fn();
    const { container } = render(
      <Slider min={0} max={100} stops={[25]} stopSnapPx={init.stopSnapPx} thumbFit="overhang" thumbs={[{ value: 10 }]} onInput={onInput} />,
    );
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 400 });
    const thumb = container.querySelector('[role="slider"]')!;
    fireEvent.pointerDown(thumb, { clientX: 40, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: x, clientY: 12, altKey: init.altKey });
    fireEvent.pointerUp(document, { clientX: x, clientY: 12, altKey: init.altKey });
    return onInput.mock.calls.at(-1)![0][0].value;
  }

  it('lands on a stop inside stopSnapPx, and passes it by with alt held', () => {
    // 106px is 26.5, 6px from the stop at 25.
    expect(dragTo(106)).toBe(25);
    expect(dragTo(106, { altKey: true })).toBe(26.5);
    expect(dragTo(106, { stopSnapPx: 4 })).toBe(26.5);
  });
});
