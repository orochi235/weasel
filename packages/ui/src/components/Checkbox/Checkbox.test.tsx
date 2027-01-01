import { describe, it, expect, vi } from 'vitest';
import { act, render, fireEvent, screen } from '@testing-library/react';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Checkbox } from './Checkbox';
import { Field } from '../Field/Field';
import { Disabled, ReadOnly } from '../Disabled';

type ResetToggleProps = {
  children?: ReactNode;
  name?: string;
  value?: string;
  className?: string;
  isSelected?: boolean;
  defaultSelected?: boolean;
  readOnly?: boolean;
  onChange?: (isSelected: boolean, modifiers: { alt: boolean }) => void;
};

/** The form-reset cases Checkbox and Switch run alike, so the two stay interchangeable. */
function formResetCases(Toggle: ComponentType<ResetToggleProps>, role: 'checkbox' | 'switch') {
  const box = () => screen.getByRole(role) as HTMLInputElement;
  const reset = async () => {
    act(() => box().form!.reset());
    await act(() => new Promise((r) => setTimeout(r, 0)));
  };

  it('keeps a click immediately after a reset', async () => {
    const onChange = vi.fn();
    render(<form><Toggle defaultSelected onChange={onChange}>x</Toggle></form>);
    fireEvent.click(box());
    onChange.mockClear();
    act(() => {
      box().form!.reset();
      box().click();
    });
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(onChange.mock.calls).toEqual([[false, { alt: false }]]);
    expect(box().checked).toBe(false);
  });

  it('goes back to defaultSelected on a form reset when uncontrolled, and stays there through a rerender', async () => {
    const onChange = vi.fn();
    const ui = (className: string) => <form><Toggle defaultSelected onChange={onChange} className={className}>x</Toggle></form>;
    const { rerender } = render(ui('a'));
    fireEvent.click(box());
    expect(box().checked).toBe(false);
    await reset();
    expect(box().checked).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith(true, { alt: false });
    rerender(ui('b'));
    expect(box().checked).toBe(true);
  });

  it('reports the first selection on a form reset when controlled, and shows it once the owner takes it', async () => {
    function Owner({ className }: { className: string }) {
      const [on, setOn] = useState(false);
      return <form><Toggle isSelected={on} onChange={setOn} className={className}>x</Toggle></form>;
    }
    const { rerender } = render(<Owner className="a" />);
    fireEvent.click(box());
    expect(box().checked).toBe(true);
    await reset();
    expect(box().checked).toBe(false);
    rerender(<Owner className="b" />);
    expect(box().checked).toBe(false);
  });

  it('keeps drawing isSelected through a form reset its controlled owner declines', async () => {
    const asked = vi.fn();
    function Owner({ className }: { className: string }) {
      const [on, setOn] = useState(false);
      return (
        <form>
          <Toggle isSelected={on} onChange={(next) => { asked(next); if (next) setOn(true); }} className={className}>x</Toggle>
        </form>
      );
    }
    const { rerender } = render(<Owner className="a" />);
    fireEvent.click(box());
    await reset();
    expect(asked).toHaveBeenLastCalledWith(false);
    expect(box().checked).toBe(true);
    rerender(<Owner className="b" />);
    expect(box().checked).toBe(true);
  });

  it('refuses a form reset while held, and keeps drawing isSelected', async () => {
    const onChange = vi.fn();
    const ui = (on: boolean, className = 'a') => <form><Toggle isSelected={on} readOnly onChange={onChange} className={className}>x</Toggle></form>;
    const { rerender } = render(ui(false));
    rerender(ui(true));
    await reset();
    expect(onChange).not.toHaveBeenCalled();
    expect(box().checked).toBe(true);
    rerender(ui(true, 'b'));
    expect(box().checked).toBe(true);
  });

  it('keeps its selection through a reset that a React onReset cancels, and reports nothing', async () => {
    const onChange = vi.fn();
    render(<form onReset={(e) => { e.stopPropagation(); e.preventDefault(); }}><Toggle onChange={onChange}>x</Toggle></form>);
    fireEvent.click(box());
    onChange.mockClear();
    await reset();
    expect(box().checked).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('goes ahead with a reset whose React onReset only stops its propagation', async () => {
    const onChange = vi.fn();
    render(<form onReset={(e) => e.stopPropagation()}><Toggle onChange={onChange}>x</Toggle></form>);
    fireEvent.click(box());
    await reset();
    expect(box().checked).toBe(false);
    expect(onChange).toHaveBeenLastCalledWith(false, { alt: false });
  });

  it('is right in form data read as the reset returns, held or not', () => {
    const ui = (on: boolean) => (
      <form>
        <Toggle isSelected={on} readOnly name="held" value="y">x</Toggle>
        <Toggle defaultSelected={false} name="free" value="y">y</Toggle>
      </form>
    );
    const { rerender } = render(ui(false));
    rerender(ui(true));
    const [, free] = screen.getAllByRole(role) as HTMLInputElement[];
    fireEvent.click(free!);
    const form = free!.form!;
    let data: FormData | undefined;
    act(() => {
      form.reset();
      data = new FormData(form);
    });
    expect(data!.get('held')).toBe('y');
    expect(data!.get('free')).toBeNull();
  });
}

describe('Checkbox', () => {
  it('toggles selected state on click', () => {
    const onChange = vi.fn();
    render(<Checkbox onChange={onChange}>Snap to grid</Checkbox>);
    const cb = screen.getByRole('checkbox') as HTMLInputElement;
    expect(cb.checked).toBe(false);
    fireEvent.click(cb);
    expect(onChange).toHaveBeenCalledWith(true, { alt: false });
  });

  it('says whether Alt was held as it changed', () => {
    const onChange = vi.fn();
    render(<Checkbox onChange={onChange}>x</Checkbox>);
    fireEvent.click(screen.getByRole('checkbox'), { altKey: true });
    expect(onChange).toHaveBeenCalledWith(true, { alt: true });
  });

  it('supports controlled value', () => {
    function Wrap() {
      const [v, setV] = useState(false);
      return <Checkbox isSelected={v} onChange={setV}>x</Checkbox>;
    }
    render(<Wrap />);
    const cb = screen.getByRole('checkbox') as HTMLInputElement;
    expect(cb.checked).toBe(false);
    fireEvent.click(cb);
    expect(cb.checked).toBe(true);
  });

  it('renders the label children', () => {
    render(<Checkbox>Visible</Checkbox>);
    expect(screen.getByText('Visible')).toBeTruthy();
  });

  it('marks the underlying input as disabled', () => {
    render(<Checkbox disabled>x</Checkbox>);
    expect((screen.getByRole('checkbox') as HTMLInputElement).disabled).toBe(true);
  });

  it('sets indeterminate on the underlying input', () => {
    render(<Checkbox indeterminate>x</Checkbox>);
    expect((screen.getByRole('checkbox') as HTMLInputElement).indeterminate).toBe(true);
  });

  it('keeps the mixed mark through a click that changes nothing', () => {
    render(<Checkbox indeterminate readOnly>x</Checkbox>);
    const cb = screen.getByRole('checkbox') as HTMLInputElement;
    fireEvent.click(cb);
    expect(cb.indeterminate).toBe(true);
    expect(cb.checked).toBe(false);
  });

  it('keeps the mixed mark while a controlled owner has not answered the click', () => {
    render(<Checkbox isSelected={false} indeterminate onChange={() => {}}>x</Checkbox>);
    const cb = screen.getByRole('checkbox') as HTMLInputElement;
    fireEvent.click(cb);
    expect(cb.indeterminate).toBe(true);
  });

  it('takes its name from a Field around it when its label renders nothing', () => {
    render(<Field label="Snap to grid"><Checkbox>{null}</Checkbox></Field>);
    expect(screen.getByRole('checkbox')).toHaveAccessibleName('Snap to grid');
  });

  describe('on a form reset', () => {
    formResetCases(Checkbox, 'checkbox');

    it('keeps the mixed mark through a form reset', async () => {
      render(<form><Checkbox isSelected indeterminate readOnly>x</Checkbox></form>);
      const cb = screen.getByRole('checkbox') as HTMLInputElement;
      act(() => cb.form!.reset());
      await act(() => new Promise((r) => setTimeout(r, 0)));
      expect(cb.indeterminate).toBe(true);
      expect(cb.checked).toBe(true);
    });
  });

  describe('required', () => {
    const form = () => screen.getByRole('checkbox').closest('form')!;

    it('blocks a submit while unchecked and free to change', () => {
      render(<form><Checkbox required>x</Checkbox></form>);
      expect(form().checkValidity()).toBe(false);
      expect(screen.getByRole('checkbox')).toHaveAttribute('aria-required', 'true');
    });

    it.each([
      ['read-only', <Checkbox required readOnly>x</Checkbox>],
      ['disabled with a reason', <Checkbox required disabled disabledReason="Locked">x</Checkbox>],
      ['held by a Disabled scope with a reason', <Disabled reason="Locked"><Checkbox required>x</Checkbox></Disabled>],
      ['held by a ReadOnly scope', <ReadOnly><Checkbox required>x</Checkbox></ReadOnly>],
    ])('does not block a submit when %s, and is still announced as required', (_, box) => {
      render(<form>{box}</form>);
      expect(form().checkValidity()).toBe(true);
      expect(screen.getByRole('checkbox')).toHaveAttribute('aria-required', 'true');
    });

    it('blocks a submit again once released', () => {
      const ui = (held: boolean) => <form><ReadOnly when={held}><Checkbox required>x</Checkbox></ReadOnly></form>;
      const { rerender } = render(ui(true));
      expect(form().checkValidity()).toBe(true);
      rerender(ui(false));
      expect(form().checkValidity()).toBe(false);
    });
  });
});
