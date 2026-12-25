import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ThemeDefinition } from '@weasel-js/theme';
import { derive, ThemeReferenceError } from '@weasel-js/theme/engine';
import { PinRepair } from './PinRepair';
import { useLabHistory } from './useLabHistory';

const draft = { name: 'probe', pins: { 'radius-md': { value: 4, type: 'dimension' }, gap: 8, fg: '{nope}' } } as unknown as ThemeDefinition;

/** Type `value` over `field` and leave it, which is when a repair field writes. */
const settle = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

describe('<PinRepair>', () => {
  afterEach(cleanup);

  it('keeps a numeric pin a number, bare or under value', () => {
    const onChange = vi.fn();
    render(<PinRepair draft={draft} fault={null} onChange={onChange} />);
    settle(screen.getByRole('textbox', { name: 'radius-md' }), '6');
    expect(onChange.mock.calls[0]![0].pins['radius-md']).toEqual({ value: 6, type: 'dimension' });
    settle(screen.getByRole('textbox', { name: 'gap' }), '12');
    expect(onChange.mock.calls[1]![0].pins.gap).toBe(12);
  });

  it('takes a decimal, a sign, or a font stack typed one key at a time', async () => {
    const start = { name: 'probe', pins: { gap: 4, font: ['Inter'] }, } as unknown as ThemeDefinition;
    let latest = start;
    function Live() {
      const [d, setD] = useState(start);
      return <PinRepair draft={d} fault={null} onChange={(next) => setD((latest = next))} />;
    }
    render(<Live />);
    const gap = screen.getByRole('textbox', { name: 'gap' });
    await userEvent.clear(gap);
    await userEvent.type(gap, '-0.5');
    expect(gap).toHaveValue('-0.5');
    await userEvent.keyboard('{Enter}');
    expect(latest.pins!.gap).toBe(-0.5);
    const font = screen.getByRole('textbox', { name: 'font' });
    await userEvent.type(font, ', Open Sans');
    expect(font).toHaveValue('Inter, Open Sans');
    await userEvent.tab();
    expect(latest.pins!.font).toEqual(['Inter', 'Open Sans']);
  });

  it('undoes a Remove right after an edit back to the edited pin', async () => {
    let latest = draft;
    function Live() {
      const h = useLabHistory(draft);
      latest = h.state;
      return (
        <>
          <PinRepair draft={h.state} fault={null} onChange={h.update} />
          <button onClick={h.undo}>Undo</button>
        </>
      );
    }
    render(<Live />);
    settle(screen.getByRole('textbox', { name: 'gap' }), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Remove pin gap' }));
    expect(latest.pins!.gap).toBeUndefined();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(latest.pins!.gap).toBe(12);
  });

  it('keeps a string pin a string', () => {
    const onChange = vi.fn();
    render(<PinRepair draft={draft} fault={null} onChange={onChange} />);
    settle(screen.getByRole('textbox', { name: 'fg' }), '{bg}');
    expect(onChange.mock.calls[0]![0].pins.fg).toBe('{bg}');
  });

  it('writes a pin declared a number as a number, and keeps an alias typed over it a string', () => {
    const typed = { name: 'probe', pins: { weight: { value: '{missing}', type: 'number' } } } as unknown as ThemeDefinition;
    const onChange = vi.fn();
    render(<PinRepair draft={typed} fault={null} onChange={onChange} />);
    const field = screen.getByRole('textbox', { name: 'weight' });
    settle(field, '4');
    expect(onChange.mock.calls[0]![0].pins.weight).toEqual({ value: 4, type: 'number' });
    settle(field, '{other}');
    expect(onChange.mock.calls[1]![0].pins.weight).toEqual({ value: '{other}', type: 'number' });
  });

  it('edits an easing or a font stack pin as text and writes it back as a list', () => {
    const lists = {
      name: 'probe',
      pins: { ease: { value: [0.4, 0, 0.2, 1], type: 'cubicBezier' }, font: ['Inter', 'sans-serif'] },
    } as unknown as ThemeDefinition;
    const onChange = vi.fn();
    render(<PinRepair draft={lists} fault={null} onChange={onChange} />);
    expect(screen.queryByText('varies by axis')).toBeNull();
    const ease = screen.getByRole('textbox', { name: 'ease' });
    expect(ease).toHaveValue('cubic-bezier(0.4, 0, 0.2, 1)');
    settle(ease, 'cubic-bezier(0.1, 0.2, 0.3, 0.4)');
    expect(onChange.mock.calls[0]![0].pins.ease).toEqual({ value: [0.1, 0.2, 0.3, 0.4], type: 'cubicBezier' });
    settle(screen.getByRole('textbox', { name: 'font' }), 'Oswald, serif');
    expect(onChange.mock.calls[1]![0].pins.font).toEqual(['Oswald', 'serif']);
  });

  /** What deriving `def` throws. */
  const faultOf = (def: ThemeDefinition): ThemeReferenceError => {
    try {
      derive(def);
    } catch (e) {
      if (e instanceof ThemeReferenceError) return e;
    }
    throw new Error('derived, or threw something else');
  };
  const suspects = () => screen.queryAllByText('named in the error').map((n) => n.closest('li')!.firstElementChild!.textContent);

  it('marks the owner of a group-qualified reference that dangles', () => {
    const def = { name: 'probe', pins: { accent: { value: '{color.old-accent}', type: 'color' }, fg: { value: '#000000', type: 'color' } } } as unknown as ThemeDefinition;
    render(<PinRepair draft={def} fault={faultOf(def)} onChange={vi.fn()} />);
    expect(suspects()).toEqual(['accent']);
  });

  it('marks every pin of a reference cycle, and not one that only leads into it', () => {
    const def = {
      name: 'probe',
      pins: { lead: { value: '{a}', type: 'color' }, a: { value: '{b}', type: 'color' }, b: { value: '{a}', type: 'color' } },
    } as unknown as ThemeDefinition;
    render(<PinRepair draft={def} fault={faultOf(def)} onChange={vi.fn()} />);
    expect(suspects()).toEqual(['a', 'b']);
  });

  it('marks only the owner the engine names, not a bystander sharing its missing target', () => {
    const two = { name: 'probe', pins: { one: { value: '{nope}', type: 'color' }, two: { value: '{nope}', type: 'color' } } } as unknown as ThemeDefinition;
    const fault = faultOf(two);
    render(<PinRepair draft={two} fault={fault} onChange={vi.fn()} />);
    expect(suspects()).toEqual([...fault.members]);
    expect(suspects()).toHaveLength(1);
  });

  it('marks no pin when the semantic at fault shares a pin\'s name', () => {
    const def = { name: 'probe', pins: { s: { value: '#000000', type: 'color' } }, semantics: { s: { from: 'nope', offset: 1, dir: 'darker' } } } as unknown as ThemeDefinition;
    render(<PinRepair draft={def} fault={{ scope: 'semantic', members: ['s'] }} onChange={vi.fn()} />);
    expect(suspects()).toEqual([]);
  });

  it('writes nothing while typing, one step when the edit settles, and nothing for an unchanged field or Escape', async () => {
    const onChange = vi.fn();
    render(<PinRepair draft={draft} fault={null} onChange={onChange} />);
    const fg = screen.getByRole('textbox', { name: 'fg' });
    await userEvent.click(fg);
    await userEvent.keyboard('{Backspace}');
    expect(fg).toHaveValue('{nope');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(fg).toHaveValue('{nope}');
    await userEvent.tab();
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(fg);
    await userEvent.keyboard('{Backspace}}{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}bg}{Enter}');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0].pins.fg).toBe('{bg}');
  });

  it('removes the pin when its Remove is pressed while its field holds typing', async () => {
    const onChange = vi.fn();
    render(<PinRepair draft={draft} fault={null} onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'fg' }), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Remove pin fg' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0].pins.fg).toBeUndefined();
  });

  it('says a pin varies by axis only when it does', () => {
    const odd = {
      name: 'probe',
      pins: { fg: { by: 'mode', dark: '#000' }, bg: { value: { nope: 1 } } },
    } as unknown as ThemeDefinition;
    render(<PinRepair draft={odd} fault={null} onChange={vi.fn()} />);
    expect(screen.getAllByText('varies by axis')).toHaveLength(1);
    expect(screen.getByText('not editable here')).toBeInTheDocument();
  });
});
