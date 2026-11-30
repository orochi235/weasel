import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { SegmentedBar, type SegmentedMode } from './SegmentedBar';
import { SLOT_ATTR } from './segmentCell';

function Inner({ onChange = () => {} }: { onChange?: (v: string) => void }) {
  const [mode, setMode] = useState('delve');
  return (
    <SegmentedBar aria-label="queue mode" value={mode} onChange={(v) => { if (v) { setMode(v); onChange(v); } }}
      items={[{ value: 'delve', label: 'delve' }, { value: 'fix', label: 'fix' }]} />
  );
}

function Panel({ onTab = () => {} }: { onTab?: (v: string | null) => void }) {
  const [tab, setTab] = useState<string | null>('queue');
  return (
    <SegmentedBar aria-label="panel" value={tab} onChange={(v) => { onTab(v); setTab(v); }} items={[
      { value: 'queue', label: 'queue', after: tab === 'queue' && <Inner /> },
      { value: 'history', label: 'history' },
    ]} />
  );
}

const outer = () => screen.getByRole('radiogroup', { name: 'panel' });
const inner = () => screen.queryByRole('radiogroup', { name: 'queue mode' });

describe('SegmentedBarItem.after', () => {
  it('draws the slot beside the segment button, not inside it', () => {
    render(<Panel />);
    const button = screen.getByRole('radio', { name: 'queue' });
    const slot = inner()!.closest(`[${SLOT_ATTR}]`)!;
    expect(button.contains(inner())).toBe(false);
    expect(slot.parentElement).toBe(button.parentElement);
    expect(button.parentElement!.parentElement).toBe(outer());
  });

  it("is the consumer's to show: false draws no slot, and the button stays mounted as it comes back", () => {
    render(<Panel />);
    const queue = screen.getByRole('radio', { name: 'queue' });
    fireEvent.click(screen.getByRole('radio', { name: 'history' }));
    expect(inner()).toBeNull();
    expect(outer().querySelector(`[${SLOT_ATTR}]`)).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'queue' }));
    expect(inner()).not.toBeNull();
    expect(screen.getByRole('radio', { name: 'queue' })).toBe(queue);
  });

  it("leaves the parent's value alone on a click in the slot", () => {
    const onTab = vi.fn();
    render(<Panel onTab={onTab} />);
    fireEvent.click(screen.getByRole('radio', { name: 'fix' }));
    expect(onTab).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'fix' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'queue' })).toHaveAttribute('aria-checked', 'true');
  });

  it.each<SegmentedMode>(['multiple', 'each', 'momentary'])('never presses the parent segment from the slot in %s mode', (mode) => {
    const pressed = vi.fn();
    const items = [{ value: 'a', label: 'A', after: <button type="button">in slot</button> }, { value: 'b', label: 'B' }];
    if (mode === 'multiple') render(<SegmentedBar aria-label="bar" mode="multiple" items={items} value={[]} onChange={pressed} />);
    else if (mode === 'each') render(<SegmentedBar aria-label="bar" mode="each" items={items.map((it) => ({ ...it, selected: false, onChange: pressed }))} />);
    else render(<SegmentedBar aria-label="bar" mode="momentary" items={items} onAction={pressed} />);
    fireEvent.click(screen.getByText('in slot'));
    fireEvent.keyDown(screen.getByText('in slot'), { key: 'Enter' });
    expect(pressed).not.toHaveBeenCalled();
  });

  it('keeps the arrow keys inside the inner bar to the inner bar', () => {
    const onTab = vi.fn();
    render(<Panel onTab={onTab} />);
    const delve = screen.getByRole('radio', { name: 'delve' });
    act(() => delve.focus());
    fireEvent.keyDown(delve, { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: 'fix' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'fix' })).toHaveAttribute('aria-checked', 'true');
    expect(onTab).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'queue' })).toHaveAttribute('aria-checked', 'true');
  });

  it("counts only the outer bar's own segments among its arrow stops", () => {
    const onTab = vi.fn();
    render(<Panel onTab={onTab} />);
    const queue = screen.getByRole('radio', { name: 'queue' });
    act(() => queue.focus());
    fireEvent.keyDown(queue, { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: 'history' })).toHaveFocus();
    expect(onTab).toHaveBeenCalledWith('history');
  });

  it('draws what the slot holds one size below the bar', () => {
    render(<Panel />);
    expect(inner()!.className).toMatch(/size_sm/);
    expect(outer().className).not.toMatch(/size_sm/);
  });

  it('keeps the smallest size for a slot in a bar already at it', () => {
    render(
      <SegmentedBar aria-label="panel" size="sm" value="queue" onChange={() => {}} items={[
        { value: 'queue', label: 'queue', after: <Inner /> },
        { value: 'history', label: 'history' },
      ]} />,
    );
    expect(inner()!.className).toMatch(/size_sm/);
  });
});

describe('SegmentedBarItem.after under a sweep', () => {
  afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

  /** An outer sweeping bar a | b{x y} | c, whose nested bar sweeps too, laid out as 10px columns in that order. */
  function setup() {
    const seen: string[][] = [];
    const innerSeen: string[][] = [];
    function Bars() {
      const [value, setValue] = useState<string[]>([]);
      const [nested, setNested] = useState<string[]>([]);
      return (
        <SegmentedBar aria-label="outer" mode="multiple" sweep value={value} onChange={(v) => { seen.push(v); setValue(v); }} items={[
          { value: 'a', label: 'a' },
          { value: 'b', label: 'b', after: (
            <SegmentedBar aria-label="nested" mode="multiple" sweep value={nested} onChange={(v) => { innerSeen.push(v); setNested(v); }}
              items={[{ value: 'x', label: 'x' }, { value: 'y', label: 'y' }]} />
          ) },
          { value: 'c', label: 'c' },
        ]} />
      );
    }
    render(<Bars />);
    const columns = ['a', 'b', 'x', 'y', 'c'].map((name) => screen.getByRole('button', { name }));
    document.elementFromPoint = (x: number) => columns[Math.floor(x / 10)] ?? null;
    const fire = (type: string, x: number): void => {
      const el = columns[Math.floor(x / 10)]!;
      act(() => {
        el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: 5 }));
      });
    };
    return { seen, innerSeen, fire };
  }

  it('does not reach into the slot from an outer segment', () => {
    const { seen, innerSeen, fire } = setup();
    fire('pointerdown', 15);
    fire('pointermove', 25);
    fire('pointermove', 35);
    fire('pointerup', 35);
    expect(seen).toEqual([['b']]);
    expect(innerSeen).toEqual([]);
  });

  it('does not start from the slot', () => {
    const { seen, fire } = setup();
    fire('pointerdown', 25);
    fire('pointermove', 45);
    fire('pointerup', 45);
    expect(seen).toEqual([]);
  });
});
