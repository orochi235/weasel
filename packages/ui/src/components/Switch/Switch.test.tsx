import { describe, it, expect, vi } from 'vitest';
import { act, render, fireEvent, screen } from '@testing-library/react';
import { SwitchContext } from 'react-aria-components';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Field } from '../Field';
import { Switch } from './Switch';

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

describe('Switch', () => {
  it('toggles selected state on click', () => {
    const onChange = vi.fn();
    render(<Switch onChange={onChange}>Wifi</Switch>);
    const sw = screen.getByRole('switch') as HTMLInputElement;
    expect(sw.checked).toBe(false);
    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true, { alt: false });
  });

  it('says whether Alt was held as it changed', () => {
    const onChange = vi.fn();
    render(<Switch onChange={onChange}>x</Switch>);
    fireEvent.click(screen.getByRole('switch'), { altKey: true });
    expect(onChange).toHaveBeenCalledWith(true, { alt: true });
  });

  it('supports controlled value', () => {
    function Wrap() {
      const [v, setV] = useState(false);
      return <Switch isSelected={v} onChange={setV}>x</Switch>;
    }
    render(<Wrap />);
    const sw = screen.getByRole('switch') as HTMLInputElement;
    fireEvent.click(sw);
    expect(sw.checked).toBe(true);
  });

  it('marks the underlying input as disabled', () => {
    render(<Switch disabled>x</Switch>);
    expect((screen.getByRole('switch') as HTMLInputElement).disabled).toBe(true);
  });

  it('renders the label children', () => {
    render(<Switch>Visible</Switch>);
    expect(screen.getByText('Visible')).toBeTruthy();
  });

  it('draws and announces a mixed state, and drops it when no longer indeterminate', () => {
    const { rerender } = render(<Switch indeterminate>Snap</Switch>);
    // A switch has no mixed state in ARIA, so a mixed one speaks as a checkbox.
    const sw = screen.getByRole('checkbox');
    expect(sw).toHaveAttribute('aria-checked', 'mixed');
    expect((sw as HTMLInputElement).indeterminate).toBe(true);
    expect(sw.closest('label')).toHaveAttribute('data-indeterminate');
    rerender(<Switch>Snap</Switch>);
    expect(sw).toHaveAttribute('role', 'switch');
    expect(sw).not.toHaveAttribute('aria-checked');
    expect((sw as HTMLInputElement).indeterminate).toBe(false);
    expect(sw.closest('label')).not.toHaveAttribute('data-indeterminate');
  });

  it('turns on from a click while indeterminate, whatever isSelected holds', () => {
    const onChange = vi.fn();
    render(<Switch indeterminate isSelected onChange={onChange}>Snap</Switch>);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith(true, { alt: false });
    expect((screen.getByRole('checkbox') as HTMLInputElement).indeterminate).toBe(true);
  });

  it('shows on after a click turns an uncontrolled indeterminate switch on', () => {
    function Wrap() {
      const [mixed, setMixed] = useState(true);
      return <Switch defaultSelected indeterminate={mixed} onChange={() => setMixed(false)}>Snap</Switch>;
    }
    render(<Wrap />);
    fireEvent.click(screen.getByRole('checkbox'));
    expect((screen.getByRole('switch') as HTMLInputElement).checked).toBe(true);
  });

  it('takes its name from the Field around it when its children render nothing', () => {
    render(<Field label="Wi-Fi"><Switch>{false}</Switch></Field>);
    expect(screen.getByRole('switch', { name: 'Wi-Fi' })).toBeInTheDocument();
  });

  it('takes its selection from a React Aria SwitchContext, controlled or as a default', () => {
    const { unmount } = render(<SwitchContext.Provider value={{ isSelected: true }}><Switch>x</Switch></SwitchContext.Provider>);
    expect((screen.getByRole('switch') as HTMLInputElement).checked).toBe(true);
    unmount();
    render(<SwitchContext.Provider value={{ defaultSelected: true }}><Switch>x</Switch></SwitchContext.Provider>);
    const sw = screen.getByRole('switch') as HTMLInputElement;
    expect(sw.checked).toBe(true);
    fireEvent.click(sw);
    expect(sw.checked).toBe(false);
  });

  describe('on a form reset', () => {
    // React Aria resets the switch; it leaves a held one's input as the reset wrote it until something renders.
    formResetCases(Switch, 'switch');
  });
});
