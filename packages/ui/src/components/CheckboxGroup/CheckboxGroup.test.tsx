import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { CheckboxGroup, type CheckboxGroupProps } from './CheckboxGroup';
import { Field } from '../Field/Field';

const ITEMS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
  { value: 'c', label: 'C', disabled: true },
  { value: 'd', label: 'D' },
];

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

function Group({ initial, seen, ...rest }: { initial: string[]; seen: string[][] } & Partial<CheckboxGroupProps<string>>) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <CheckboxGroup aria-label="Letters" items={ITEMS} {...rest} value={value}
      onChange={(next) => { seen.push(next); setValue(next); }} />
  );
}

const boxes = (role: 'checkbox' | 'switch' = 'checkbox') => screen.getAllByRole(role) as HTMLInputElement[];
const checked = (role: 'checkbox' | 'switch' = 'checkbox') => boxes(role).map((b) => b.checked);

describe('CheckboxGroup', () => {
  it('keeps a number and the string of its digits apart as boxes', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const items = [{ value: 1, label: 'one' }, { value: '1', label: 'text one' }];
    const { rerender } = render(<CheckboxGroup<string | number> aria-label="n" items={items} value={[1]} onChange={() => {}} />);
    rerender(<CheckboxGroup<string | number> aria-label="n" items={[{ value: 0, label: 'zero' }, ...items]} value={[1]} onChange={() => {}} />);
    expect(error.mock.calls.filter((args) => String(args[0]).includes('same key'))).toEqual([]);
    expect(checked()).toEqual([false, true, false]);
    error.mockRestore();
  });

  it('names its group and flips one box on a click', () => {
    const seen: string[][] = [];
    render(<Group initial={['a']} seen={seen} />);
    expect(screen.getByRole('group', { name: 'Letters' })).toBeTruthy();
    fireEvent.click(boxes()[1]!);
    expect(seen).toEqual([['a', 'b']]);
    expect(checked()).toEqual([true, true, false, false]);
  });

  it('solos a box on Alt-click, leaving a disabled one alone, and turns every one back on with a second', () => {
    const seen: string[][] = [];
    render(<Group initial={['a', 'b', 'c']} seen={seen} />);
    fireEvent.click(boxes()[3]!, { altKey: true });
    expect(checked()).toEqual([false, false, true, true]);
    fireEvent.click(boxes()[3]!, { altKey: true });
    expect(checked()).toEqual([true, true, true, true]);
    expect(seen).toHaveLength(2);
  });

  it('solos a switch on Alt-click too', () => {
    const seen: string[][] = [];
    render(<Group initial={['a', 'b', 'd']} seen={seen} control="switch" />);
    fireEvent.click(boxes('switch')[0]!, { altKey: true });
    expect(checked('switch')).toEqual([true, false, false, false]);
    fireEvent.click(boxes('switch')[0]!, { altKey: true });
    expect(checked('switch')).toEqual([true, true, false, true]);
  });

  it('draws a mixed value as an indeterminate box, which a click turns on', () => {
    const seen: string[][] = [];
    render(<Group initial={[]} seen={seen} mixedValues={['b']} />);
    expect(boxes()[1]!.indeterminate).toBe(true);
    fireEvent.click(boxes()[1]!);
    expect(seen).toEqual([['b']]);
  });

  it('draws a mixed value as a mixed switch, which a click turns on', () => {
    const seen: string[][] = [];
    render(<Group initial={[]} seen={seen} control="switch" mixedValues={['b']} />);
    // A switch has no mixed state in ARIA, so the mixed one speaks as a checkbox.
    const mixed = screen.getByRole('checkbox', { name: 'B' });
    expect(mixed).toHaveAttribute('aria-checked', 'mixed');
    expect(screen.getByRole('switch', { name: 'A' })).not.toHaveAttribute('aria-checked');
    fireEvent.click(mixed);
    expect(seen).toEqual([['b']]);
  });

  it('turns every enabled box back on when the last one on is cleared, with refill', () => {
    const seen: string[][] = [];
    render(<Group initial={['b']} seen={seen} refill />);
    fireEvent.click(boxes()[1]!);
    expect(checked()).toEqual([true, true, false, true]);
    expect(seen).toHaveLength(1);
  });

  it('changes nothing while read-only', () => {
    const seen: string[][] = [];
    render(<Group initial={['a']} seen={seen} readOnly />);
    fireEvent.click(boxes()[1]!);
    fireEvent.click(boxes()[1]!, { altKey: true });
    expect(seen).toEqual([]);
  });

  describe('sweep', () => {
    it('keeps a touch from scrolling only while a sweep can change something', () => {
      const group = () => screen.getByRole('group', { name: 'Letters' });
      const { rerender } = render(<Group initial={[]} seen={[]} />);
      expect(group().hasAttribute('data-sweeps')).toBe(false);
      rerender(<Group initial={[]} seen={[]} sweep />);
      expect(group().hasAttribute('data-sweeps')).toBe(true);
      rerender(<Group initial={[]} seen={[]} sweep readOnly />);
      expect(group().hasAttribute('data-sweeps')).toBe(false);
    });

    function setup(initial: string[]) {
      const seen: string[][] = [];
      render(<Group initial={initial} seen={seen} sweep />);
      const items = boxes().map((b) => b.closest('[data-sweep-index]')!);
      // Each item a 10px row.
      document.elementFromPoint = (_x: number, y: number) => items[Math.floor(y / 10)] ?? null;
      const fire = (type: string, y: number, init: PointerEventInit = {}): void => {
        act(() => {
          (items[Math.floor(y / 10)] ?? items[0]!).dispatchEvent(new PointerEvent(type, {
            bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: 5, clientY: y, ...init,
          }));
        });
      };
      return { seen, fire };
    }

    it('sets every box a drag reaches to what the press set the first, skipping a disabled one', () => {
      const { fire } = setup([]);
      fire('pointerdown', 5);
      fire('pointermove', 35);
      fire('pointerup', 35);
      expect(checked()).toEqual([true, true, false, true]);
    });

    it('solos the boxes an Alt-drag reaches', () => {
      const { fire } = setup(['a', 'b', 'd']);
      fire('pointerdown', 5, { altKey: true });
      fire('pointermove', 15, { altKey: true });
      fire('pointerup', 15, { altKey: true });
      expect(checked()).toEqual([true, true, false, false]);
    });

    it('does not take the click a sweep ends with for a flip', () => {
      const { fire, seen } = setup([]);
      fire('pointerdown', 5);
      fire('pointermove', 15);
      fire('pointerup', 15);
      fireEvent.click(boxes()[1]!, { detail: 1 });
      expect(seen.at(-1)).toEqual(['a', 'b']);
      expect(checked()).toEqual([true, true, false, false]);
    });

    it('reports a sweep once as it is released', () => {
      const { fire, seen } = setup([]);
      fire('pointerdown', 5);
      fire('pointermove', 15);
      expect(checked()).toEqual([true, true, false, false]);
      expect(seen).toEqual([]);
      fire('pointerup', 15);
      expect(seen).toEqual([['a', 'b']]);
    });

    it('puts a mixed box back mixed when a sweep that set it is canceled, with onCancel alone', () => {
      const seen: string[][] = [];
      const onCancel = vi.fn();
      render(<Group initial={['a']} seen={seen} sweep mixedValues={['b']} onCancel={onCancel} />);
      const items = boxes().map((b) => b.closest('[data-sweep-index]')!);
      document.elementFromPoint = (_x: number, y: number) => items[Math.floor(y / 10)] ?? null;
      const fire = (type: string, y: number): void => {
        act(() => {
          items[Math.floor(y / 10)]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: 5, clientY: y }));
        });
      };
      fire('pointerdown', 15);
      fire('pointermove', 35);
      expect(checked()).toEqual([true, true, false, true]);
      act(() => { items[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
      expect(checked()).toEqual([true, false, false, false]);
      expect((boxes()[1] as HTMLInputElement).indeterminate).toBe(true);
      expect(seen).toEqual([]);
      expect(onCancel).toHaveBeenCalledTimes(1);
      fire('pointerup', 35);
    });
  });

  it('takes a Field\'s name, description and error on the group, leaving its boxes to their own labels', () => {
    render(
      <Field label="Overlays" description="Shown on canvas" error="Pick one">
        <CheckboxGroup items={ITEMS} value={[]} onChange={() => {}} />
      </Field>,
    );
    const group = screen.getByRole('group');
    expect(group).toHaveAccessibleName('Overlays');
    expect(group).toHaveAccessibleDescription(expect.stringContaining('Shown on canvas'));
    expect(group).toHaveAttribute('aria-invalid', 'true');
    for (const box of boxes()) {
      expect(box).not.toHaveAttribute('aria-describedby');
      expect(box).not.toHaveAttribute('aria-invalid');
    }
    expect(boxes()[0]).toHaveAccessibleName('A');
  });

  describe('on a form reset', () => {
    const reset = async (form: HTMLFormElement) => {
      act(() => form.reset());
      await act(() => new Promise((r) => setTimeout(r, 0)));
      await act(() => new Promise((r) => setTimeout(r, 0)));
    };

    for (const control of ['checkbox', 'switch'] as const) {
      it(`returns every changed ${control} to the value at mount, in one change`, async () => {
        const seen: string[][] = [];
        render(<form><Group initial={['a', 'b']} seen={seen} control={control} /></form>);
        fireEvent.click(boxes(control)[0]!);
        fireEvent.click(boxes(control)[1]!);
        fireEvent.click(boxes(control)[3]!);
        expect(checked(control)).toEqual([false, false, false, true]);
        seen.length = 0;
        const form = boxes(control)[0]!.form!;
        let now: boolean[] = [];
        act(() => {
          form.reset();
          now = checked(control);
        });
        expect(now).toEqual([true, true, false, false]);
        await act(() => new Promise((r) => setTimeout(r, 0)));
        expect(seen).toEqual([['a', 'b']]);
        expect(checked(control)).toEqual([true, true, false, false]);
      });

      it(`keeps the selection through a canceled reset (${control})`, async () => {
        const seen: string[][] = [];
        render(<form onReset={(e) => e.preventDefault()}><Group initial={['a']} seen={seen} control={control} /></form>);
        fireEvent.click(boxes(control)[1]!);
        seen.length = 0;
        await reset(boxes(control)[0]!.form!);
        expect(seen).toEqual([]);
        expect(checked(control)).toEqual([true, true, false, false]);
      });

      it(`reports nothing while held, or when the selection is already the value at mount (${control})`, async () => {
        const seen: string[][] = [];
        const { rerender } = render(<form><Group initial={['a']} seen={seen} control={control} /></form>);
        await reset(boxes(control)[0]!.form!);
        expect(seen).toEqual([]);
        fireEvent.click(boxes(control)[1]!);
        seen.length = 0;
        rerender(<form><Group initial={['a']} seen={seen} control={control} readOnly /></form>);
        await reset(boxes(control)[0]!.form!);
        expect(seen).toEqual([]);
        expect(checked(control)).toEqual([true, true, false, false]);
      });
    }

    it('restores visible choices and keeps a hidden choice selected', async () => {
      const onChange = vi.fn();
      const group = (value: string[], filtered = false) => (
        <form><CheckboxGroup aria-label="Letters" items={filtered ? ITEMS.slice(0, 1) : ITEMS} value={value} onChange={onChange} /></form>
      );
      const { rerender } = render(group(['a']));
      rerender(group(['b'], true));
      await reset(boxes()[0]!.form!);
      expect(onChange.mock.calls).toEqual([[['a', 'b'], []]]);
    });

    it('leaves a disabled item as it is', async () => {
      const seen: string[][] = [];
      const Owner = () => {
        const [value, setValue] = useState<string[]>(['a']);
        return (
          <form>
            <button type="button" onClick={() => setValue(['c'])}>set</button>
            <CheckboxGroup aria-label="Letters" items={ITEMS} value={value} onChange={(next) => { seen.push(next); setValue(next); }} />
          </form>
        );
      };
      render(<Owner />);
      fireEvent.click(screen.getByRole('button', { name: 'set' }));
      await reset(boxes()[0]!.form!);
      expect(seen).toEqual([['a', 'c']]);
      expect(checked()).toEqual([true, false, true, false]);
    });
  });
});
