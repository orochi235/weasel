import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import { arcShape } from '@weasel-js/geom';
import { Along } from '../Along';
import { Slider } from './Slider';
import { useDetents, type DetentsOptions } from './useDetents';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { stubRect } from './testing/stubRect';

const RATES = [0.25, 0.5, 1, 2, 4];

type Options<V extends string | number> = DetentsOptions<V> & { labels?: 'all' | 'ends' | 'none' };

function Detents<V extends string | number>({ labels, ...options }: Options<V>) {
  return <Slider aria-label="Playback rate" stopLabels={labels} {...useDetents(options)} />;
}

function renderRate(props: Partial<Options<number>> = {}) {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const view = render(
    <Detents items={RATES} value={1} formatLabel={(r) => `${r}×`} onInput={onInput} onChange={onChange} {...props} />,
  );
  const thumb = view.container.querySelector('[role="slider"]') as HTMLElement;
  const track = thumb.parentElement as HTMLElement;
  const full: DOMRect = { x: 0, y: 0, width: 200, height: 24, top: 0, left: 0, right: 200, bottom: 24, toJSON: () => ({}) };
  track.getBoundingClientRect = () => full;
  return { ...view, thumb, track, onInput, onChange };
}

/** {@link useDetents} over a value it holds itself, the first item to start. */
function useDetentsOf({ items, onInput, ...rest }: Omit<DetentsOptions<number>, 'value' | 'items'> & { items: readonly number[] }) {
  const [value, setValue] = useState(items[0]!);
  return useDetents({ items, value, ...rest, onInput: (v, i) => { onInput?.(v, i); setValue(v); } });
}

const ticks = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[data-slider-tick]'));
const labels = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[data-slider-stop-label]'));

const thumbEl = () => document.querySelector<HTMLElement>('[role="slider"]')!;

describeEditProtocol<number>('useDetents', {
  value: 0.5,
  render: (value, { onInput, onChange, onCancel }, hold) => {
    const Rate = () => <Slider aria-label="Rate" {...useDetents({ items: RATES, value, onInput, onChange, onCancel })} {...hold} />;
    return Rate();
  },
  drawn: () => thumbEl().getAttribute('aria-valuetext'),
  drag: {
    target: () => { stubRect(thumbEl().parentElement!, { width: 200 }); return thumbEl(); },
    from: { clientX: 50, clientY: 12 }, to: { clientX: 150, clientY: 12 }, past: { clientX: 200, clientY: 12 },
  },
  key: { target: thumbEl, key: 'ArrowRight' },
});

describe('useDetents spacing', () => {
  // The whole point: 0.25/0.5/1/2/4 is geometric, so a linear value track would
  // bunch four of the five detents into the first fifth of it.
  it('spaces detents evenly however the values are distributed', () => {
    const { container } = renderRate();
    expect(ticks(container).map((t) => t.dataset.fraction)).toEqual(['0', '0.25', '0.5', '0.75', '1']);
  });

  it('parks the thumb on its detent, not on its value', () => {
    const { thumb } = renderRate({ value: 1 });
    expect(thumb.style.left).toBe('50%');
  });

  it('spaces two detents at the ends', () => {
    const { container } = renderRate({ items: [10, 1000], value: 10 });
    expect(ticks(container).map((t) => t.dataset.fraction)).toEqual(['0', '1']);
  });

  it('renders a lone detent without dividing by zero', () => {
    const { container, thumb } = renderRate({ items: [1], value: 1 });
    expect(ticks(container)).toHaveLength(1);
    expect(thumb.style.left).toBe('0%');
  });
});

describe('useDetents labels', () => {
  it('labels every detent through formatLabel', () => {
    const { container } = renderRate();
    expect(labels(container).map((l) => l.textContent)).toEqual(['0.25×', '0.5×', '1×', '2×', '4×']);
  });

  it('falls back to the value when no format is given', () => {
    const { container } = renderRate({ formatLabel: undefined });
    expect(labels(container).map((l) => l.textContent)).toEqual(['0.25', '0.5', '1', '2', '4']);
  });

  it('takes an explicit label over the format', () => {
    const { container } = renderRate({ items: [0.25, { value: 1, label: 'normal' }, 4], value: 1 });
    expect(labels(container).map((l) => l.textContent)).toEqual(['0.25×', 'normal', '4×']);
  });

  it('labels only the ends when asked', () => {
    const { container } = renderRate({ labels: 'ends' });
    expect(labels(container).map((l) => l.textContent)).toEqual(['0.25×', '4×']);
  });

  it('drops the label row entirely when asked', () => {
    const { container } = renderRate({ labels: 'none' });
    expect(labels(container)).toHaveLength(0);
  });

  it('marks the selected label so it can be styled', () => {
    const { container } = renderRate({ value: 2 });
    expect(labels(container).map((l) => l.dataset.selected)).toEqual([undefined, undefined, undefined, 'true', undefined]);
  });

  // The thumb already announces the value as aria-valuetext; a second copy in
  // the tree would have a screen reader read every detent on focus.
  it('keeps the labels out of the accessibility tree', () => {
    const { container } = renderRate();
    expect(container.querySelector('[data-slider-stop-labels]')!.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('useDetents accessibility', () => {
  it('announces the chosen value, not the index it rides on', () => {
    const { thumb } = renderRate({ value: 2 });
    expect(thumb.getAttribute('role')).toBe('slider');
    expect(thumb.getAttribute('aria-valuemin')).toBe('0');
    expect(thumb.getAttribute('aria-valuemax')).toBe('4');
    expect(thumb.getAttribute('aria-valuenow')).toBe('3');
    expect(thumb.getAttribute('aria-valuetext')).toBe('2×');
    expect(thumb.getAttribute('aria-label')).toBe('Playback rate');
  });

  it('prefers an item ariaLabel for the spoken form', () => {
    const { thumb } = renderRate({
      items: [0.25, { value: 1, label: '1×', ariaLabel: 'normal speed' }, 4],
      value: 1,
    });
    expect(thumb.getAttribute('aria-valuetext')).toBe('normal speed');
  });

  it('speaks a non-string label as its value', () => {
    const { thumb } = renderRate({ items: [{ value: 1, label: <b>one</b> }], value: 1 });
    expect(thumb.getAttribute('aria-valuetext')).toBe('1');
  });

  it('is focusable', () => {
    const { thumb } = renderRate();
    expect(thumb.getAttribute('tabindex')).toBe('0');
  });
});

describe('useDetents keyboard', () => {
  it('steps one detent per arrow press', () => {
    const { thumb, onInput } = renderRate({ value: 1 });
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(onInput).toHaveBeenCalledWith(2, 3);
  });

  it('steps back down', () => {
    const { thumb, onInput } = renderRate({ value: 1 });
    fireEvent.keyDown(thumb, { key: 'ArrowLeft' });
    expect(onInput).toHaveBeenCalledWith(0.5, 1);
  });

  it('holds at the ends', () => {
    const { thumb, onInput } = renderRate({ value: 4 });
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(onInput).not.toHaveBeenCalled();
  });

  it('jumps to either end', () => {
    const { thumb, onInput } = renderRate({ value: 1 });
    fireEvent.keyDown(thumb, { key: 'Home' });
    expect(onInput).toHaveBeenLastCalledWith(0.25, 0);
    fireEvent.keyDown(thumb, { key: 'End' });
    expect(onInput).toHaveBeenLastCalledWith(4, 4);
  });

  it('offers a detent again after the consumer declined it', () => {
    const { thumb, onInput } = renderRate({ value: 1 });
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(onInput).toHaveBeenCalledTimes(2);
  });

  it('commits a keystroke, since there is no gesture to wait out', () => {
    const { thumb, onChange } = renderRate({ value: 1 });
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith(2, 3);
  });
});

describe('useDetents pointer', () => {
  it('picks the detent nearest a track click', () => {
    const { track, onInput } = renderRate({ value: 1 });
    // 155/200 = 0.775, nearest detent 0.75 -> index 3 -> 2x.
    fireEvent.pointerDown(track, { clientX: 155, clientY: 12, button: 0 });
    expect(onInput).toHaveBeenCalledWith(2, 3);
  });

  it('commits on release', () => {
    const { track, onChange } = renderRate({ value: 1 });
    fireEvent.pointerDown(track, { clientX: 155, clientY: 12, button: 0 });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, { clientX: 155, clientY: 12 });
    expect(onChange).toHaveBeenCalledWith(2, 3);
  });

  it('does not commit a press that chose nothing', () => {
    const { track, onInput, onChange } = renderRate({ value: 1 });
    // Dead centre is the detent the thumb already sits on.
    fireEvent.pointerDown(track, { clientX: 100, clientY: 12, button: 0 });
    fireEvent.pointerUp(document, { clientX: 100, clientY: 12 });
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports each detent a drag crosses exactly once', () => {
    const { thumb, onInput } = renderRate({ value: 1 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 152, clientY: 12 });
    fireEvent.pointerMove(document, { clientX: 158, clientY: 12 });
    fireEvent.pointerMove(document, { clientX: 196, clientY: 12 });
    expect(onInput.mock.calls).toEqual([
      [2, 3],
      [4, 4],
    ]);
  });
});

describe('useDetents fast drags', () => {
  it('reports every detent a single move skips over, in order', () => {
    const { thumb, onInput } = renderRate({ value: 0.25 });
    fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    expect(onInput.mock.calls).toEqual([
      [0.5, 1],
      [1, 2],
      [2, 3],
      [4, 4],
    ]);
  });
});

describe('useDetents value resolution', () => {
  it('shows the nearest detent for a number that is not one of them', () => {
    const { thumb } = renderRate({ value: 1.6 });
    expect(thumb.getAttribute('aria-valuenow')).toBe('3');
  });

  it('sends nothing for a press that lets go where it landed on a thumb drawn off its value', () => {
    const { thumb, track, onInput, onChange } = renderRate({ value: 1.6 });
    for (const pressed of [thumb, track]) {
      fireEvent.pointerDown(pressed, { clientX: 150, clientY: 12, button: 0 });
      fireEvent.pointerUp(document, { clientX: 150, clientY: 12 });
    }
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not emit while resolving a stray value', () => {
    const { onInput, onChange } = renderRate({ value: 1.6 });
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('falls back to the first detent when the values are not numeric', () => {
    const onInput = vi.fn();
    const { container } = render(
      <Detents items={['low', 'mid', 'high']} value={'gone' as 'low'} onInput={onInput} />,
    );
    const thumb = container.querySelector('[role="slider"]') as HTMLElement;
    expect(thumb.getAttribute('aria-valuenow')).toBe('0');
    expect(thumb.getAttribute('aria-valuetext')).toBe('low');
  });
});

describe('useDetents degenerate input', () => {
  it('renders nothing rather than crashing on an empty list', () => {
    const { container } = render(<Detents items={[]} value={1} onInput={() => {}} />);
    expect(container.querySelector('[role="slider"]')).toBeNull();
    expect(ticks(container)).toHaveLength(0);
  });
});

describe('useDetents on a curve', () => {
  it("an Along's shape reaches the slider it drives", () => {
    const top = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 });
    const { container } = render(
      <Along shape={top}>
        <Detents items={RATES} value={1} onInput={() => {}} />
      </Along>,
    );
    expect(container.querySelector('[role="slider"]')!.hasAttribute('aria-orientation')).toBe(false);
  });
});

describe('useDetents with a thumb list it cannot decode', () => {
  it('ends a drag as a cancel when the detent list shrinks under it', () => {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const view = render(<Detents items={['a', 'b', 'c']} value="a" onChange={onChange} onCancel={onCancel} />);
    const thumb = view.container.querySelector('[role="slider"]') as HTMLElement;
    stubRect(thumb.parentElement!, { width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    view.rerender(<Detents items={['a', 'b']} value="a" onChange={onChange} onCancel={onCancel} />);
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12 });
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when its only thumb is removed', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const Removable = () => <Slider aria-label="Rate" onRemoveThumb={() => true} {...useDetents({ items: RATES, value: 1, onInput, onChange, onCancel })} />;
    const { container } = render(<Removable />);
    fireEvent.contextMenu(container.querySelector('[role="slider"]')!);
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe('useDetents whose items change under a drag', () => {
  /** Drags from the first item to the last, renders `next` in place of `items`, and releases there. */
  function released(items: string[], next: string[], previews: boolean) {
    const [onInput, onChange, onCancel] = [vi.fn(), vi.fn(), vi.fn()];
    function Rate({ list }: { list: string[] }) {
      const [value, setValue] = useState(items[0]!);
      return <Detents items={list} value={value} onInput={previews ? (v, i) => { onInput(v, i); setValue(v); } : undefined} onChange={onChange} onCancel={onCancel} />;
    }
    const view = render(<Rate list={items} />);
    const thumb = view.container.querySelector('[role="slider"]') as HTMLElement;
    stubRect(thumb.parentElement!, { width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    onInput.mockClear();
    view.rerender(<Rate list={next} />);
    const drawn = thumb.getAttribute('aria-valuetext');
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12 });
    view.unmount();
    return { drawn, input: onInput.mock.calls, change: onChange.mock.calls, canceled: onCancel.mock.calls.length };
  }

  it.each([true, false])('cancels a release on a detent another has replaced (previewing: %s)', (previews) => {
    const got = released(['low', 'medium', 'high'], ['low', 'medium', 'auto'], previews);
    expect(got).toEqual({ drawn: 'low', input: previews ? [['low', 0]] : [], change: [], canceled: 1 });
  });

  it.each([true, false])('commits the detent it previewed at the index that one has moved to (previewing: %s)', (previews) => {
    const got = released(['low', 'medium', 'high'], ['high', 'low', 'medium'], previews);
    expect(got).toEqual({ drawn: 'high', input: [], change: [['high', 0]], canceled: 0 });
  });
});

describe('useDetents with a repeated value', () => {
  function Repeats({ items, onInput }: { items: number[]; onInput: (v: number, i: number) => void }) {
    return <Slider aria-label="Rate" {...useDetentsOf({ items, onInput })} />;
  }

  it('steps by key past two that share a value, each drawn and announced as itself', () => {
    const onInput = vi.fn();
    const { container } = render(<Repeats items={[1, 1, 2]} onInput={onInput} />);
    const thumb = container.querySelector('[role="slider"]') as HTMLElement;
    for (const now of ['1', '2']) {
      fireEvent.keyDown(thumb, { key: 'ArrowRight' });
      expect(thumb.getAttribute('aria-valuenow')).toBe(now);
    }
    expect(onInput.mock.calls).toEqual([[1, 1], [2, 2]]);
  });

  it('stays where a drag left it, and goes back to the one it began on when canceled', () => {
    const onInput = vi.fn();
    const { container } = render(<Repeats items={[1, 2, 1]} onInput={onInput} />);
    const thumb = container.querySelector('[role="slider"]') as HTMLElement;
    stubRect(thumb.parentElement!, { width: 200 });
    const now = () => thumb.getAttribute('aria-valuenow');
    const drag = () => {
      fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
      fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
      expect(now()).toBe('2');
    };
    drag();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(now()).toBe('0');
    expect(onInput).toHaveBeenLastCalledWith(1, 0);
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12 });
    drag();
    fireEvent.pointerUp(document, { clientX: 200, clientY: 12 });
    expect(now()).toBe('2');
  });
});

describe('useDetents for a commit-only caller', () => {
  it('speaks the detent a drag previews, and the value again once the drag is canceled', () => {
    const onChange = vi.fn();
    const view = render(<Detents items={['low', 'medium', 'high']} value="low" onChange={onChange} />);
    const thumb = view.container.querySelector('[role="slider"]') as HTMLElement;
    stubRect(thumb.parentElement!, { width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    expect(thumb.getAttribute('aria-valuenow')).toBe('2');
    expect(thumb.getAttribute('aria-valuetext')).toBe('high');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(thumb.getAttribute('aria-valuetext')).toBe('low');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('useDetents cancel', () => {
  it('puts a controlled value between detents back as it was, not on the detent it rounds to', () => {
    const heard: number[] = [];
    function Controlled() {
      const [value, setValue] = useState(1.6);
      return (
        <>
          <output>{value}</output>
          <Detents items={[1, 2, 3]} value={value} onInput={(v) => { heard.push(v); setValue(v); }} onChange={setValue} />
        </>
      );
    }
    const view = render(<Controlled />);
    const thumb = view.container.querySelector('[role="slider"]') as HTMLElement;
    stubRect(thumb.parentElement!, { width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(heard).toEqual([3, 1.6]);
    expect(view.container.querySelector('output')!.textContent).toBe('1.6');
  });

  it('hears each detent moved back through, and the start alone from a cancel or a hold', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    const Rate = ({ disabled }: { disabled?: boolean }) => (
      <Slider aria-label="Rate" disabled={disabled} {...useDetentsOf({ items: [10, 20, 30, 40], onInput, onCancel })} />
    );
    const view = render(<Rate />);
    const thumb = view.container.querySelector('[role="slider"]') as HTMLElement;
    stubRect(thumb.parentElement!, { width: 300 });
    const heard = () => onInput.mock.calls.splice(0).map(([v]) => v);
    const drag = (...xs: number[]) => {
      fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
      for (const clientX of xs) fireEvent.pointerMove(document, { clientX, clientY: 12 });
    };
    drag(300, 0);
    expect(heard()).toEqual([20, 30, 40, 30, 20, 10]);
    fireEvent.pointerMove(document, { clientX: 300, clientY: 12 });
    heard();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(heard()).toEqual([10]);
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(document, { clientX: 300, clientY: 12 });
    drag(300);
    heard();
    view.rerender(<Rate disabled />);
    expect(heard()).toEqual([10]);
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
