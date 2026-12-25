import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { I18nProvider } from 'react-aria';
import { NumberField } from './NumberField';
import { Field } from '../Field/Field';
import s from './NumberField.module.css';

describe('NumberField', () => {
  function getInput(c: HTMLElement) {
    return c.querySelector('input') as HTMLInputElement;
  }

  it('renders the formatted value in the input', () => {
    const { container } = render(<NumberField label="Width" defaultValue={120} />);
    expect(getInput(container).value).toBe('120');
  });

  it('fires onChange with the parsed number on commit', () => {
    const onChange = vi.fn();
    const { container } = render(<NumberField label="X" defaultValue={1} onChange={onChange} />);
    const input = getInput(container);
    fireEvent.change(input, { target: { value: '42' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(42);
  });

  it('follows a controlled value when it changes', () => {
    const { container, rerender } = render(<NumberField label="Q" value={10} onChange={() => {}} />);
    expect(getInput(container).value).toBe('10');
    rerender(<NumberField label="Q" value={42} onChange={() => {}} />);
    expect(getInput(container).value).toBe('42');
  });

  it('renders increment and decrement buttons by default', () => {
    const { container } = render(<NumberField label="X" defaultValue={0} />);
    expect(container.querySelector('[slot="increment"]')).toBeTruthy();
    expect(container.querySelector('[slot="decrement"]')).toBeTruthy();
  });

  it('omits steppers when hideSteppers is set', () => {
    const { container } = render(<NumberField label="X" hideSteppers defaultValue={0} />);
    expect(container.querySelector('[slot="increment"]')).toBeNull();
  });

  /** jsdom resolves no CSS and the module proxy answers to any key, so the
   *  class only proves the component asked for the fit rules — the painted
   *  width is a browser check. */
  describe("width='fit'", () => {
    function root(container: HTMLElement) {
      return container.querySelector('[data-rac]') as HTMLElement;
    }

    it('fills by default — no fit class', () => {
      const { container } = render(<NumberField aria-label="X" defaultValue={1} />);
      expect(root(container).classList.contains(s.fit)).toBe(false);
    });

    it('asks for the fit class when width is fit', () => {
      const { container } = render(<NumberField aria-label="X" width="fit" defaultValue={1} />);
      expect(root(container).classList.contains(s.fit)).toBe(true);
    });
  });

  it('threads placeholder to the input', () => {
    const { container } = render(<NumberField aria-label="X" value={NaN} placeholder="Mixed" />);
    expect(getInput(container)).toHaveAttribute('placeholder', 'Mixed');
  });

  it('shows a mixed field empty, reading Mixed over its placeholder', () => {
    const { container } = render(<NumberField aria-label="X" value={4} placeholder="Width" mixed />);
    expect(getInput(container).value).toBe('');
    expect(getInput(container)).toHaveAttribute('placeholder', 'Mixed');
  });

  it('stays uncontrolled through mixed, keeping what was typed while mixed', () => {
    const onChange = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container, rerender } = render(<NumberField aria-label="X" defaultValue={5} mixed onChange={onChange} />);
    fireEvent.change(getInput(container), { target: { value: '7' } });
    fireEvent.blur(getInput(container));
    expect(onChange).toHaveBeenCalledWith(7);
    rerender(<NumberField aria-label="X" defaultValue={5} onChange={onChange} />);
    expect(getInput(container).value).toBe('7');
    expect(warn.mock.calls.filter(([m]) => String(m).includes('controlled'))).toEqual([]);
    warn.mockRestore();
  });

  // A proxy: jsdom does no layout, so this pins the attribute the stylesheet orders by.
  it('puts the steppers at the start unless told otherwise', () => {
    const side = (el: HTMLElement) => getInput(el).parentElement!.getAttribute('data-stepper-side');
    expect(side(render(<NumberField aria-label="A" defaultValue={1} />).container)).toBe('start');
    expect(side(render(<NumberField aria-label="B" defaultValue={1} stepperSide="end" />).container)).toBe('end');
  });
});

describe('NumberField steppers', () => {
  it("are named in the field's locale, with the field's name", () => {
    const { getByRole } = render(
      <I18nProvider locale="de-DE">
        <NumberField label="Breite" defaultValue={1} />
      </I18nProvider>,
    );
    expect(getByRole('button', { name: 'Breite erhöhen' })).toBeTruthy();
    expect(getByRole('button', { name: 'Breite verringern' })).toBeTruthy();
  });

  it.each([
    ['a visible label', { label: 'Širina' }],
    ['aria-label', { 'aria-label': 'Širina' }],
    ['aria-labelledby', { 'aria-labelledby': 'w' }],
  ])('tell the decrement to decrease in Slovenian, named by %s', (_, naming) => {
    const { getByRole } = render(
      <I18nProvider locale="sl-SI">
        <span id="w">Širina</span>
        <NumberField {...naming} defaultValue={1} />
      </I18nProvider>,
    );
    expect(getByRole('button', { name: 'Povečajte Širina' })).toBeTruthy();
    expect(getByRole('button', { name: 'Zmanjšajte Širina' })).toBeTruthy();
  });

  it.each([
    ['a visible label', { label: '幅' }],
    ['aria-label', { 'aria-label': '幅' }],
  ])('read alike in Japanese however the field is named, by %s', (_, naming) => {
    const { getByRole } = render(
      <I18nProvider locale="ja-JP">
        <NumberField {...naming} defaultValue={1} />
      </I18nProvider>,
    );
    expect(getByRole('button', { name: '幅 拡大' })).toBeTruthy();
    expect(getByRole('button', { name: '幅 縮小' })).toBeTruthy();
  });

  it('are named by the Field around them', () => {
    const { getByRole } = render(<Field label="Width"><NumberField defaultValue={1} /></Field>);
    expect(getByRole('button', { name: 'Increase Width' })).toBeTruthy();
  });

  it('are named as the input is, by aria-labelledby over aria-label', () => {
    const { getByRole } = render(
      <I18nProvider locale="de-DE">
        <span id="w">Breite</span>
        <NumberField aria-labelledby="w" aria-label="Maß" defaultValue={1} />
      </I18nProvider>,
    );
    expect(getByRole('button', { name: 'Breite erhöhen' })).toBeTruthy();
  });

  it('are named after a native label outside the field', () => {
    const { getByRole } = render(<><label htmlFor="width">Width</label><NumberField id="width" defaultValue={1} /></>);
    expect(getByRole('button', { name: 'Increase Width' })).toBeTruthy();
    expect(getByRole('button', { name: 'Decrease Width' })).toBeTruthy();
  });

  it('are named after a label wrapped around the field, without their own glyphs', () => {
    const { getByRole } = render(<label>Width <NumberField defaultValue={1} /></label>);
    expect(getByRole('button', { name: 'Increase Width' })).toBeTruthy();
  });

  it('keep a name of their own over a native label', () => {
    const { getByRole } = render(<><label htmlFor="width">Width</label><NumberField id="width" incrementAriaLabel="Wider" defaultValue={1} /></>);
    expect(getByRole('button', { name: 'Wider' })).toBeTruthy();
  });

  it('take a name of their own where one is given', () => {
    const { getByRole } = render(<NumberField label="Width" decrementAriaLabel="Narrower" defaultValue={1} />);
    expect(getByRole('button', { name: 'Narrower' })).toBeTruthy();
  });
});
