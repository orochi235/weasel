import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { SegmentedBar } from '../Segmented/SegmentedBar';
import { CheckboxGroup } from '../CheckboxGroup/CheckboxGroup';
import { ToggleChips } from './ToggleChips';

const ITEMS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
  { value: 'c', label: 'C', disabled: true },
  { value: 'd', label: 'D' },
  { value: 'e', label: 'E' },
];

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

function Chips({ initial = [], sweep, seen = [] }: { initial?: string[]; sweep?: boolean; seen?: string[][] }) {
  const [value, setValue] = useState<string[]>(initial);
  return <ToggleChips aria-label="letters" items={ITEMS} value={value} sweep={sweep} onChange={(next) => { seen.push(next); setValue(next); }} />;
}

const pressed = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-pressed'));

describe('ToggleChips', () => {
  it('holds touches from scrolling only while it sweeps', () => {
    const { rerender } = render(<Chips />);
    expect(screen.getByRole('group').hasAttribute('data-sweeps')).toBe(false);
    rerender(<Chips sweep />);
    expect(screen.getByRole('group').hasAttribute('data-sweeps')).toBe(true);
  });

  it('keeps a set disabled for a reason in the tab order, its chips reachable by the arrows', () => {
    render(<ToggleChips aria-label="letters" disabled disabledReason="Locked by the template" items={ITEMS} value={[]} onChange={() => {}} />);
    const chips = screen.getAllByRole('button');
    expect(chips.filter((b) => b.tabIndex === 0)).toEqual([chips[0]]);
    act(() => chips[0]!.focus());
    fireEvent.keyDown(chips[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(chips[1]);
  });

  it('leaves touches to scroll when no chip can be swept', () => {
    const at = (props: { disabled?: boolean; readOnly?: boolean }, items = ITEMS) => (
      <ToggleChips aria-label="letters" sweep items={items} value={[]} onChange={() => {}} {...props} />
    );
    const { rerender } = render(at({ disabled: true }));
    expect(screen.getByRole('group').hasAttribute('data-sweeps')).toBe(false);
    rerender(at({ readOnly: true }));
    expect(screen.getByRole('group').hasAttribute('data-sweeps')).toBe(false);
    rerender(at({}, ITEMS.map((it) => ({ ...it, disabled: true }))));
    expect(screen.getByRole('group').hasAttribute('data-sweeps')).toBe(false);
  });

  it('keeps a number and the string of its digits apart as chips', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const items = [{ value: 1, label: 'one' }, { value: '1', label: 'text one' }];
    const { rerender } = render(<ToggleChips<string | number> aria-label="n" items={items} value={[1]} onChange={() => {}} />);
    rerender(<ToggleChips<string | number> aria-label="n" items={[{ value: 0, label: 'zero' }, ...items]} value={[1]} onChange={() => {}} />);
    expect(error.mock.calls.filter((args) => String(args[0]).includes('same key'))).toEqual([]);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['zero', 'one', 'text one']);
    error.mockRestore();
  });

  it('is a named group of toggle buttons, each marking its state', () => {
    render(<ToggleChips aria-label="letters" items={ITEMS} value={['b']} mixedValues={['d']} onChange={() => {}} />);
    expect(screen.getByRole('group', { name: 'letters' })).toBeTruthy();
    expect(pressed()).toEqual(['false', 'true', 'false', 'mixed', 'false']);
    expect(screen.getAllByRole('button').map((b) => b.dataset.state)).toEqual(['off', 'on', 'off', 'mixed', 'off']);
  });

  it('flips a chip on a click, and turns a mixed one on', () => {
    const onChange = vi.fn();
    render(<ToggleChips items={ITEMS} value={['b']} mixedValues={['d']} onChange={onChange} />);
    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[0]!);
    expect(onChange).toHaveBeenLastCalledWith(['b', 'a'], ['d']);
    fireEvent.click(buttons[1]!);
    expect(onChange).toHaveBeenLastCalledWith([], ['d']);
    fireEvent.click(buttons[3]!);
    expect(onChange).toHaveBeenLastCalledWith(['b', 'd'], []);
  });

  it('ignores a disabled chip, and every chip when the set is read-only', () => {
    const onChange = vi.fn();
    const { rerender } = render(<ToggleChips items={ITEMS} value={[]} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole('button')[2]!);
    rerender(<ToggleChips items={ITEMS} value={[]} onChange={onChange} readOnly />);
    fireEvent.click(screen.getAllByRole('button')[0]!);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves focus with the arrows, skipping a disabled chip, and flips the focused chip with Space', () => {
    render(<Chips />);
    const buttons = screen.getAllByRole('button');
    act(() => buttons[1]!.focus());
    fireEvent.keyDown(buttons[1]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(buttons[3]);
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'false']);
    fireEvent.keyDown(buttons[3]!, { key: ' ' });
    expect(pressed()).toEqual(['false', 'false', 'false', 'true', 'false']);
    fireEvent.keyDown(buttons[3]!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(buttons[1]);
    fireEvent.keyDown(buttons[1]!, { key: 'Enter' });
    expect(pressed()).toEqual(['false', 'true', 'false', 'true', 'false']);
  });

  describe('solo', () => {
    it('turns an Alt-clicked chip on and every other off, in one change, and the same Alt-click turns them back on', () => {
      const seen: string[][] = [];
      render(<Chips initial={['a', 'd']} seen={seen} />);
      const buttons = screen.getAllByRole('button');
      fireEvent.click(buttons[1]!, { altKey: true });
      expect(pressed()).toEqual(['false', 'true', 'false', 'false', 'false']);
      fireEvent.click(buttons[1]!, { altKey: true });
      expect(pressed()).toEqual(['true', 'true', 'false', 'true', 'true']);
      expect(seen).toEqual([['b'], ['b', 'a', 'd', 'e']]);
    });

    it('leaves a disabled chip as it is, and counts a mixed chip as off', () => {
      const onChange = vi.fn();
      const on = [{ value: 'x', label: 'X', disabled: true }, ...ITEMS.slice(0, 2)];
      const { rerender } = render(<ToggleChips items={on} value={['x', 'a']} mixedValues={['b']} onChange={onChange} />);
      fireEvent.click(screen.getAllByRole('button')[1]!, { altKey: true });
      expect(onChange).toHaveBeenLastCalledWith(['x', 'a', 'b'], []);
      rerender(<ToggleChips items={on} value={['x']} mixedValues={['b']} onChange={onChange} />);
      fireEvent.click(screen.getAllByRole('button')[1]!, { altKey: true });
      expect(onChange).toHaveBeenLastCalledWith(['x', 'a'], []);
    });

    it('solos the focused chip on Alt+Space and Alt+Enter', () => {
      render(<Chips initial={['a', 'b']} />);
      const buttons = screen.getAllByRole('button');
      fireEvent.keyDown(buttons[3]!, { key: ' ', altKey: true });
      expect(pressed()).toEqual(['false', 'false', 'false', 'true', 'false']);
      fireEvent.keyDown(buttons[3]!, { key: 'Enter', altKey: true });
      expect(pressed()).toEqual(['true', 'true', 'false', 'true', 'true']);
    });
  });

  it('reports enabled mixed chips as off after a solo and keeps disabled mixed chips mixed', () => {
    const onChange = vi.fn();
    render(<ToggleChips aria-label="letters" items={ITEMS} value={['a', 'd']} mixedValues={['b', 'c']} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'A' }), { altKey: true });
    expect(onChange).toHaveBeenCalledWith(['a'], ['c']);
  });

  describe('sweep', () => {
    /** Lays the chips out as 10px columns and returns a pointer driver. */
    function setup(initial: string[] = []) {
      const seen: string[][] = [];
      render(<Chips initial={initial} sweep seen={seen} />);
      const buttons = screen.getAllByRole('button');
      document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
      const fire = (type: string, x: number, altKey = false): void => {
        const el = buttons[Math.floor(x / 10)] ?? buttons[0]!;
        act(() => {
          el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5, altKey }));
        });
      };
      return { seen, buttons, fire };
    }

    it('sets every chip a drag reaches to what the press set the first to, skipping a disabled one', () => {
      const { fire } = setup();
      fire('pointerdown', 5);
      fire('pointermove', 45);
      fire('pointerup', 45);
      expect(pressed()).toEqual(['true', 'true', 'false', 'true', 'true']);
      fire('pointerdown', 15);
      fire('pointermove', 35);
      fire('pointerup', 35);
      expect(pressed()).toEqual(['true', 'false', 'false', 'false', 'true']);
    });

    it('does not take the click a sweep ends with for a toggle', () => {
      const { seen, fire, buttons } = setup();
      fire('pointerdown', 5);
      fire('pointermove', 15);
      fire('pointerup', 15);
      fireEvent.click(buttons[1]!, { detail: 1 });
      expect(seen).toEqual([['a', 'b']]);
    });

    it('puts a mixed chip back mixed when a sweep that set it is canceled, reporting only onCancel', () => {
      const onChange = vi.fn();
      const onCancel = vi.fn();
      render(<ToggleChips aria-label="letters" sweep items={ITEMS} value={['a']} mixedValues={['b']} onChange={onChange} onCancel={onCancel} />);
      const buttons = screen.getAllByRole('button');
      document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
      const fire = (type: string, x: number): void => {
        act(() => {
          buttons[Math.floor(x / 10)]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 }));
        });
      };
      fire('pointerdown', 15);
      fire('pointermove', 25);
      expect(pressed()).toEqual(['true', 'true', 'false', 'false', 'false']);
      fire('pointercancel', 25);
      expect(pressed()).toEqual(['true', 'mixed', 'false', 'false', 'false']);
      expect(onChange).not.toHaveBeenCalled();
      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('puts the chips back when the sweep is canceled', () => {
      const { fire } = setup(['e']);
      fire('pointerdown', 5);
      fire('pointermove', 35);
      fire('pointercancel', 35);
      expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'true']);
    });

    it('solos what an Alt-drag reaches, from the states at the press, wherever Alt is at the release', () => {
      const { fire } = setup(['d', 'e']);
      fire('pointerdown', 5, true);
      fire('pointermove', 15);
      fire('pointermove', 5);
      fire('pointerup', 5);
      expect(pressed()).toEqual(['true', 'true', 'false', 'false', 'false']);
    });

    it('turns every chip back on from an Alt-drag that stays on the one chip on', () => {
      const { fire } = setup(['b']);
      fire('pointerdown', 11, true);
      fire('pointermove', 19, true);
      fire('pointerup', 19, true);
      expect(pressed()).toEqual(['true', 'true', 'false', 'true', 'true']);
    });

    it('puts the chips back when an Alt-drag is canceled', () => {
      const { fire } = setup(['d', 'e']);
      fire('pointerdown', 5, true);
      fire('pointermove', 15, true);
      fire('pointercancel', 15, true);
      expect(pressed()).toEqual(['false', 'false', 'false', 'true', 'true']);
    });
  });
});


describe.each(['chips', 'bar', 'checkboxes'] as const)('%s sweep edit endings', (kind) => {
  it.each([false, true])('blocks key edits and cancels on a hold, with onInput: %s', (previews) => {
    const onCancel = vi.fn();
    const onChange = vi.fn();
    const onInput = vi.fn();
    function Host({ readOnly }: { readOnly: boolean }) {
      const [value, setValue] = useState<string[]>([]);
      const props = {
        'aria-label': 'letters', items: ITEMS, value, readOnly, sweep: true, onChange, onCancel,
        onInput: previews ? (next: string[]) => { onInput(next); setValue(next); } : undefined,
      };
      if (kind === 'bar') return <SegmentedBar {...props} mode="multiple" />;
      if (kind === 'checkboxes') return <CheckboxGroup {...props} />;
      return <ToggleChips {...props} />;
    }
    const { rerender } = render(<Host readOnly={false} />);
    const controls = screen.getAllByRole(kind === 'checkboxes' ? 'checkbox' : 'button');
    document.elementFromPoint = (x: number) => controls[Math.floor(x / 10)] ?? null;
    const first = controls[0]!;
    const last = controls.at(-1)!;
    fireEvent.pointerDown(first, { pointerId: 1, button: 0, buttons: 1, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(last, { pointerId: 1, button: 0, buttons: 1, clientX: 45, clientY: 5 });
    expect(fireEvent.keyDown(first, { key: ' ', altKey: true })).toBe(false);
    expect(fireEvent.keyDown(first, { key: 'Enter' })).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    rerender(<Host readOnly />);
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(last, { pointerId: 1, button: 0, clientX: 45, clientY: 5 });
    expect(onChange).not.toHaveBeenCalled();
    if (previews) expect(onInput).toHaveBeenLastCalledWith([]);
  });
});
