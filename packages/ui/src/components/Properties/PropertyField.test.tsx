import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { rotationDegreesUnit } from '@weasel-js/core';
import { withInfinity, unit } from '@weasel-js/quantity';
import type { PrefLeaf, PrefValueBase } from '@weasel-js/prefs';
import { FitScope } from '../FitLabel/FitLabel';
import { prefFieldProps } from '../Prefs/leafDrawing/prefField';
import { PropertyControl, PropertyField, type PropertyNumberFieldProps } from './PropertyField';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { 'test-registry': PrefValueBase<'test-registry', string> }
}

type SliderProps = Omit<PropertyNumberFieldProps, 'name'>;

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
];

describe('PropertyField mixed and unset', () => {
  it('draws a mixed checkbox indeterminate', () => {
    render(<PropertyField kind="boolean" label="Visible" value={undefined} mixed onChange={() => {}} />);
    const box = screen.getByRole('checkbox', { name: 'Visible' }) as HTMLInputElement;
    expect(box.indeterminate).toBe(true);
    expect(box.checked).toBe(false);
  });

  it('keeps a mixed checkbox indeterminate until its owner answers the click', () => {
    const onChange = vi.fn();
    render(<PropertyField kind="boolean" label="Visible" value={undefined} mixed onChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Visible' }) as HTMLInputElement;
    fireEvent.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(box.indeterminate).toBe(true);
  });

  it('dims an unset switch, which has no form for it', () => {
    render(
      <PropertyField kind="boolean" control="switch" label="Snap" value={undefined} unset onChange={() => {}} />,
    );
    expect(screen.getByRole('switch', { name: 'Snap' }).closest('[title="Not set"]')).not.toBeNull();
  });

  it('dims a boolean with no value as not set, as its readout draws the dash', () => {
    render(
      <>
        <PropertyField kind="boolean" control="switch" label="Snap" value={undefined} onChange={() => {}} />
        <PropertyField kind="boolean" label="Visible" value={undefined} onChange={() => {}} />
        <PropertyField kind="boolean" label="Locked" value={undefined} mixed onChange={() => {}} />
      </>,
    );
    expect(screen.getByRole('switch', { name: 'Snap' }).closest('[title="Not set"]')).not.toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Visible' }).closest('[title="Not set"]')).not.toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Locked' }).closest('[title="Not set"]')).toBeNull();
  });

  it('leaves a mixed number empty and says so', () => {
    render(<PropertyField kind="number" label="Radius" value={4} mixed onChange={() => {}} />);
    const field = screen.getByRole('spinbutton', { name: 'Radius' });
    expect(field).toHaveValue('');
    expect(field).toHaveAttribute('placeholder', 'Mixed');
  });

  it('says a mixed number\'s typing was abandoned, having no value to give back', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    render(<PropertyField kind="number" label="Radius" value={4} mixed onInput={onInput} onChange={() => {}} onCancel={onCancel} />);
    const field = screen.getByRole('spinbutton', { name: 'Radius' });
    field.focus();
    fireEvent.change(field, { target: { value: '9' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(onInput.mock.calls).toEqual([[9]]);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('parks a mixed slider and reads out no value', () => {
    render(
      <PropertyField
        kind="number"
        control="slider"
        label="Opacity"
        value={0.5}
        mixed
        min={0}
        max={1}
        step={0.01}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('slider', { name: 'Opacity' })).toBeDisabled();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Opacity' })).toBeNull();
  });

  it('chooses no option for an unset select, rather than its first', () => {
    render(<PropertyField kind="enum" label="Mode" value={undefined} unset options={OPTIONS} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: /Mode/ })).toHaveTextContent('—');
  });
});

describe('PropertyField text drafting', () => {
  it('reports each keystroke live and the settled text once', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<PropertyField kind="string" label="Name" value="a" onInput={onInput} onChange={onChange} />);
    const field = screen.getByRole('textbox', { name: 'Name' });
    fireEvent.change(field, { target: { value: 'ab' } });
    fireEvent.change(field, { target: { value: 'abc' } });
    expect(field).toHaveValue('abc');
    expect(onInput.mock.calls).toEqual([['ab'], ['abc']]);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(field);
    expect(onChange.mock.calls).toEqual([['abc']]);
  });

  it('settles on Enter, and commits nothing for an edit that changed nothing', () => {
    const onChange = vi.fn();
    render(<PropertyField kind="string" label="Name" value="a" onInput={() => {}} onChange={onChange} />);
    const field = screen.getByRole('textbox', { name: 'Name' });
    act(() => { field.focus(); });
    fireEvent.change(field, { target: { value: 'a' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'b' } });
    act(() => { field.focus(); });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onChange.mock.calls).toEqual([['b']]);
  });
});

describe('PropertyField enum choices', () => {
  it('lists Unset first in a clearable radio group, checked while nothing is chosen, and clears through it', () => {
    const onClear = vi.fn();
    const onChange = vi.fn();
    render(<PropertyField kind="enum" control="radio" label="Mode" value="a" options={OPTIONS} onChange={onChange} onClear={onClear} />);
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('value'))).toHaveLength(3);
    fireEvent.click(screen.getByRole('radio', { name: 'Unset' }));
    expect(onClear).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('offers Unset in a clearable select, and nowhere without onClear', () => {
    const onClear = vi.fn();
    const { rerender } = render(<PropertyField kind="enum" label="Mode" value="a" options={OPTIONS} onChange={() => {}} onClear={onClear} />);
    fireEvent.click(screen.getByRole('button', { name: /Mode/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Unset' }));
    expect(onClear).toHaveBeenCalled();
    rerender(<PropertyField kind="enum" label="Mode" value="a" options={OPTIONS} onChange={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Mode/ }));
    expect(screen.queryByRole('option', { name: 'Unset' })).toBeNull();
  });

  it('draws a toggle as segments that say which one is chosen, and move with the arrows', () => {
    const onChange = vi.fn();
    render(
      <PropertyField kind="enum" control="toggle" label="Mode" value="a" options={OPTIONS} onChange={onChange} />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Mode' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Alpha' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Beta' })).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(screen.getByRole('radio', { name: 'Beta' }));
    expect(onChange).toHaveBeenCalledWith('b');
    onChange.mockClear();
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Alpha' }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('makes a clearable toggle toggle buttons: the lit one clears, the arrows only move, and mixed shows', () => {
    const onChange = vi.fn();
    const onClear = vi.fn();
    const { rerender } = render(
      <PropertyField kind="enum" control="toggle" label="Mode" value="a" options={OPTIONS} onChange={onChange} onClear={onClear} />,
    );
    const alpha = screen.getByRole('button', { name: 'Alpha' });
    expect(alpha).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(alpha, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(alpha);
    expect(onClear).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Beta' }));
    expect(onChange).toHaveBeenCalledWith('b');
    rerender(
      <PropertyField kind="enum" control="toggle" label="Mode" value="a" mixed options={OPTIONS} onChange={onChange} onClear={onClear} />,
    );
    expect(screen.getByRole('button', { name: 'Alpha' })).toHaveAttribute('aria-pressed', 'mixed');
  });

  const GLYPHED = [
    { value: 'a', label: 'Alpha', glyph: <svg data-testid="alpha-glyph" /> },
    { value: 'b', label: 'Beta' },
  ];

  it('names a glyph segment by its label and tips it with the label', () => {
    render(<PropertyField kind="enum" control="toggle" label="Mode" value="b" options={GLYPHED} onChange={() => {}} />);
    const alpha = screen.getByRole('radio', { name: 'Alpha' });
    expect(alpha).toContainElement(screen.getByTestId('alpha-glyph'));
    expect(alpha.textContent).toBe('');
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => alpha.focus());
    expect(screen.getByRole('tooltip').textContent).toBe('Alpha');
  });

  it('gives a segment showing its own label no tooltip', () => {
    render(<PropertyField kind="enum" control="toggle" label="Mode" value="a" options={GLYPHED} onChange={() => {}} />);
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => screen.getByRole('radio', { name: 'Beta' }).focus());
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it("draws a select option's glyph beside its label, in the trigger and in the list", () => {
    render(<PropertyField kind="enum" label="Mode" value="a" options={GLYPHED} onChange={() => {}} />);
    const trigger = screen.getByRole('button', { name: /Mode/ });
    expect(trigger).toContainElement(screen.getByTestId('alpha-glyph'));
    expect(trigger).toHaveTextContent('Alpha');
    act(() => { fireEvent.click(trigger); });
    const alpha = screen.getByRole('option', { name: 'Alpha' });
    expect(alpha.querySelector('[data-testid="alpha-glyph"]')).not.toBeNull();
  });

  it('leaves the short forms out of a select, which has room for the label', () => {
    const lettered = [{ value: 'a', label: 'Alpha', short: ['A'] }];
    render(
      <FitScope value={{ step: 1, register: () => () => {} }}>
        <PropertyField kind="enum" label="Mode" value="a" options={lettered} onChange={() => {}} />
      </FitScope>,
    );
    expect(screen.getByRole('button', { name: /Mode/ })).toHaveTextContent('Alpha');
  });

  it('draws a radio as a radio group, with its disabled options', () => {
    render(
      <PropertyField
        kind="enum"
        control="radio"
        label="Mode"
        value="a"
        options={[...OPTIONS, { value: 'c', label: 'Gamma', disabled: true }]}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Alpha' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Gamma' })).toBeDisabled();
  });
});

describe('PropertyField color alpha', () => {
  const swatch = () => screen.getByLabelText('Tint', { selector: 'input[type="color"]' });

  it('keeps an alpha held in the hex through both the swatch and the track', () => {
    const onChange = vi.fn();
    render(<PropertyField kind="color" label="Tint" value="#336699cc" alpha onInput={onChange} onChange={onChange} />);
    expect(swatch()).toHaveValue('#336699');
    fireEvent.input(swatch(), { target: { value: '#00ff00' } });
    expect(onChange).toHaveBeenLastCalledWith('#00ff00cc');
    fireEvent.input(screen.getByRole('slider', { name: 'Tint opacity' }), { target: { value: '50' } });
    expect(onChange).toHaveBeenLastCalledWith('#00ff0080');
  });

  it('reports an alpha held apart through its own callbacks, committing when the picker closes', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onAlphaInput = vi.fn();
    const onAlphaChange = vi.fn();
    render(
      <PropertyField
        kind="color"
        label="Tint"
        value="#336699"
        alpha={0.5}
        onInput={onInput}
        onChange={onChange}
        onAlphaInput={onAlphaInput}
        onAlphaChange={onAlphaChange}
      />,
    );
    fireEvent.input(swatch(), { target: { value: '#00ff00' } });
    expect(onInput).toHaveBeenLastCalledWith('#00ff00');
    expect(onAlphaInput).not.toHaveBeenCalled();
    // The picker closing: a native `change`, before any blur.
    act(() => { swatch().dispatchEvent(new Event('change', { bubbles: true })); });
    expect(onChange.mock.calls).toEqual([['#00ff00']]);
    const track = screen.getByRole('slider', { name: 'Tint opacity' });
    fireEvent.pointerDown(track);
    fireEvent.input(track, { target: { value: '25' } });
    expect(onAlphaInput).toHaveBeenLastCalledWith(0.25);
    fireEvent.pointerUp(track);
    expect(onAlphaChange).toHaveBeenLastCalledWith(0.25);
  });

  it('commits each half of an apart alpha when its live callback already moved the value', () => {
    const onChange = vi.fn();
    const onAlphaChange = vi.fn();
    function Followed() {
      const [value, setValue] = useState('#336699');
      const [alpha, setAlpha] = useState(0.5);
      return (
        <PropertyField
          kind="color"
          label="Tint"
          value={value}
          alpha={alpha}
          onInput={setValue}
          onChange={onChange}
          onAlphaInput={setAlpha}
          onAlphaChange={onAlphaChange}
        />
      );
    }
    render(<Followed />);
    fireEvent.input(swatch(), { target: { value: '#00ff00' } });
    act(() => { swatch().dispatchEvent(new Event('change', { bubbles: true })); });
    expect(onChange.mock.calls).toEqual([['#00ff00']]);
    expect(onAlphaChange).not.toHaveBeenCalled();
    const track = screen.getByRole('slider', { name: 'Tint opacity' });
    fireEvent.pointerDown(track);
    fireEvent.input(track, { target: { value: '25' } });
    fireEvent.pointerUp(track);
    expect(onAlphaChange.mock.calls).toEqual([[0.25]]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('draws a disabled alpha track inert', () => {
    render(<PropertyField kind="color" label="Tint" value="#336699" alpha={1} alphaDisabled onChange={() => {}} />);
    expect(screen.getByRole('slider', { name: 'Tint opacity' })).toBeDisabled();
  });
});

describe('PropertyField number', () => {
  const width = (props: { onChange: (n: number) => void; onInput?: (n: number) => void }) =>
    render(
      <PropertyField
        kind="number"
        label="Width"
        value={2}
        min={0}
        max={10}
        step={0.5}
        unit="cm"
        accepts={{ cm: 1, mm: 0.1 }}
        {...props}
      />,
    );

  it('reports every keystroke that reads, units and all, through onInput and never onChange', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    width({ onInput, onChange });
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    fireEvent.change(field, { target: { value: '1' } });
    fireEvent.change(field, { target: { value: '15mm' } });
    fireEvent.change(field, { target: { value: '15x' } });
    expect(onInput.mock.calls).toEqual([[1], [1.5]]);
    // Text that ends unreadable gives back the value typing began from, and commits nothing.
    fireEvent.blur(field);
    expect(onInput.mock.calls).toEqual([[1], [1.5], [2]]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('splits live keystrokes from the value settled on blur', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    width({ onInput, onChange });
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    fireEvent.change(field, { target: { value: '15mm' } });
    expect(onInput).toHaveBeenLastCalledWith(1.5);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(field);
    expect(onChange.mock.calls).toEqual([[1.5]]);
  });

  it('steps like a spin button, within its bounds', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    width({ onInput, onChange });
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    fireEvent.keyDown(field, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(2.5);
    expect(onInput).toHaveBeenLastCalledWith(2.5);
    fireEvent.keyDown(field, { key: 'PageUp' });
    expect(onChange).toHaveBeenLastCalledWith(7);
    fireEvent.keyDown(field, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it("is named by the row's label", () => {
    render(<PropertyField kind="number" label="Radius" value={4} onChange={() => {}} />);
    expect(screen.getByLabelText('Radius', { selector: 'input' })).toHaveAttribute('role', 'spinbutton');
  });

  it('draws steppers only when asked', () => {
    const onChange = vi.fn();
    const { rerender } = render(<PropertyControl kind="number" name="N" value={1} onChange={onChange} />);
    expect(screen.queryByRole('button', { name: /^Increase/ })).toBeNull();
    rerender(<PropertyControl kind="number" name="N" value={1} steppers onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /^Increase/ }));
    expect(onChange).toHaveBeenLastCalledWith(2);
  });
});

describe('PropertyField checkbox', () => {
  it("toggles from the row's label text", () => {
    const onChange = vi.fn();
    render(<PropertyField kind="boolean" label="Visible" value={false} onChange={onChange} />);
    fireEvent.click(screen.getByText('Visible'));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('PropertyControl', () => {
  it('brings a slider its editable readout, with no row around them', () => {
    const onChange = vi.fn();
    const { container } = render(
      <PropertyControl kind="number" control="slider" name="Size" value={40} min={0} max={100} onChange={onChange} />,
    );
    expect(container.querySelector('label')).toBeNull();
    const readout = screen.getByRole('spinbutton', { name: 'Size' });
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: '70' } });
    fireEvent.blur(readout);
    expect(onChange).toHaveBeenCalledWith(70);
  });

  it.each([
    ['PropertyControl', (p: SliderProps) => <PropertyControl {...p} name="Size" />],
    ['PropertyField', (p: SliderProps) => <PropertyField {...p} label="Size" />],
  ])('lets a commit-only %s slider move, then commits where it stopped', (_, draw) => {
    const onChange = vi.fn();
    render(draw({ kind: 'number', control: 'slider', value: 40, min: 0, max: 100, onChange }));
    const track = screen.getByRole('slider', { name: 'Size' }) as HTMLInputElement;
    fireEvent.input(track, { target: { value: '60' } });
    expect(track.value).toBe('60');
    expect(screen.getByRole('spinbutton', { name: 'Size' })).toHaveValue('60');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(track);
    expect(onChange).toHaveBeenCalledWith(60);
  });

  it('steps a slider from its readout, which is the tab stop the track is not', () => {
    const onChange = vi.fn();
    render(
      <PropertyControl
        kind="number"
        control="slider"
        name="Size"
        value={40}
        min={0}
        max={100}
        step={5}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('slider', { name: 'Size' })).toHaveAttribute('tabindex', '-1');
    const readout = screen.getByRole('spinbutton', { name: 'Size' });
    fireEvent.focus(readout);
    fireEvent.keyDown(readout, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(45);
    fireEvent.keyDown(readout, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith(0);
    fireEvent.blur(readout);
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});

describe('prefFieldProps', () => {
  const setValue = vi.fn();

  it('shows a number in its display unit and stores what comes back, clamped', () => {
    const leaf: PrefLeaf = {
      kind: 'number',
      name: 'Rotation',
      description: '',
      default: 0,
      min: 0,
      max: Math.PI,
      unit: rotationDegreesUnit,
    };
    const field = prefFieldProps(leaf, { value: Math.PI / 2, setValue });
    if (field?.kind !== 'number') throw new Error('expected a number field');
    expect(field.value).toBeCloseTo(90);
    expect(field.max).toBeCloseTo(180);
    field.onChange(270);
    expect(setValue.mock.lastCall?.[0]).toBeCloseTo(Math.PI);
  });

  it('reads and writes an enum through its encoding', () => {
    const leaf: PrefLeaf = {
      kind: 'enum',
      name: 'Dash',
      description: '',
      default: 'solid',
      options: [
        { value: 'solid', label: 'Solid' },
        { value: 'dashed', label: 'Dashed' },
      ],
      encoding: {
        read: (stored) => (Array.isArray(stored) ? 'dashed' : 'solid'),
        write: (option) => (option === 'dashed' ? [4, 2] : undefined),
      },
    };
    const field = prefFieldProps(leaf, { value: [4, 2], unset: false, setValue });
    if (field?.kind !== 'enum') throw new Error('expected an enum field');
    expect(field.value).toBe('dashed');
    field.onChange('solid');
    expect(setValue).toHaveBeenLastCalledWith(undefined);
  });

  it('leaves an object leaf and an app-defined kind to the surface', () => {
    const object: PrefLeaf = { kind: 'object', name: 'Stroke', description: '', default: {}, children: {} };
    const custom = { kind: 'test-registry', name: 'Shape', description: '', default: 'rect' } as PrefLeaf;
    expect(prefFieldProps(object, { value: {}, setValue })).toBeNull();
    expect(prefFieldProps(custom, { value: 'rect', setValue })).toBeNull();
  });
});

describe('an endless slider end', () => {
  const NEVER = withInfinity(unit('ms'), 'never');

  it('reads its word at Infinity, with no unit beside it, and the track at the stop', () => {
    render(<PropertyControl kind="number" control="slider" name="Cut" value={Infinity} min={0} max={5000} step={50} unit="ms" display={NEVER} endless="max" onChange={() => {}} />);
    expect(screen.getByRole('spinbutton', { name: 'Cut' })).toHaveValue('never');
    expect(screen.getByRole('spinbutton', { name: 'Cut' })).toHaveAttribute('aria-valuetext', 'never');
    expect(screen.queryByText('ms')).toBeNull();
    expect((screen.getByRole('slider', { name: 'Cut' }) as HTMLInputElement).value).toBe('5050');
    expect(screen.getByRole('slider', { name: 'Cut' })).toHaveAttribute('max', '5050');
  });

  it('keeps the unit on a finite value', () => {
    render(<PropertyControl kind="number" control="slider" name="Cut" value={250} min={0} max={5000} step={50} unit="ms" endless="max" onChange={() => {}} />);
    expect(screen.getByRole('spinbutton', { name: 'Cut' })).toHaveValue('250');
    expect(screen.getByText('ms')).toBeInTheDocument();
  });

  it('reports Infinity for the stop one step past the range, from the track and from the keyboard', () => {
    const onChange = vi.fn();
    render(<PropertyControl kind="number" control="slider" name="Cut" value={5000} min={0} max={5000} step={50} endless="max" onInput={onChange} onChange={onChange} />);
    fireEvent.input(screen.getByRole('slider', { name: 'Cut' }), { target: { value: '5050' } });
    expect(onChange).toHaveBeenLastCalledWith(Infinity);
    fireEvent.keyDown(screen.getByRole('spinbutton', { name: 'Cut' }), { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(Infinity);
  });

  it('keeps the top of the range as a value of its own', () => {
    const onChange = vi.fn();
    render(<PropertyControl kind="number" control="slider" name="Cut" value={4950} min={0} max={5000} step={50} endless="max" onInput={onChange} onChange={onChange} />);
    fireEvent.input(screen.getByRole('slider', { name: 'Cut' }), { target: { value: '5000' } });
    expect(onChange).toHaveBeenLastCalledWith(5000);
    fireEvent.keyDown(screen.getByRole('spinbutton', { name: 'Cut' }), { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(5000);
  });

  it('steps down off infinity onto the top of the range', () => {
    const onChange = vi.fn();
    render(<PropertyControl kind="number" control="slider" name="Cut" value={Infinity} min={0} max={5000} step={50} endless="max" onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('spinbutton', { name: 'Cut' }), { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith(5000);
  });

  it('commits Infinity when its word is typed, and clamps it on a bounded end', () => {
    const onChange = vi.fn();
    const { rerender } = render(<PropertyControl kind="number" control="slider" name="Cut" value={10} min={0} max={5000} display={NEVER} endless="max" onChange={onChange} />);
    const readout = screen.getByRole('spinbutton', { name: 'Cut' });
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: 'Never' } });
    fireEvent.blur(readout);
    expect(onChange).toHaveBeenLastCalledWith(Infinity);
    rerender(<PropertyControl kind="number" control="slider" name="Cut" value={10} min={0} max={5000} display={NEVER} onChange={onChange} />);
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: '∞' } });
    fireEvent.blur(readout);
    expect(onChange).toHaveBeenLastCalledWith(5000);
  });

  it('carries a pref leaf’s word and keeps its Infinity', () => {
    const write = vi.fn();
    const leaf: PrefLeaf = { kind: 'number', name: 'Cap', description: 'Cap each step at', default: 64, min: 16, max: 64, step: 8, control: 'slider', endless: 'max', infinity: 'uncapped' };
    expect((prefFieldProps(leaf, { value: Infinity, setValue: write }) as PropertyNumberFieldProps).value).toBe(Infinity);
    function Harness() {
      const [value, setValue] = useState<unknown>(Infinity);
      const field = prefFieldProps(leaf, {
        value,
        setValue: (v: unknown) => {
          write(v);
          setValue(v);
        },
      }) as PropertyNumberFieldProps;
      return <PropertyControl {...field} name="Cap" />;
    }
    render(<Harness />);
    expect(screen.getByRole('spinbutton', { name: 'Cap' })).toHaveValue('uncapped');
    fireEvent.input(screen.getByRole('slider', { name: 'Cap' }), { target: { value: '24' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Cap' }));
    expect(write).toHaveBeenLastCalledWith(24);
    fireEvent.input(screen.getByRole('slider', { name: 'Cap' }), { target: { value: '64' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Cap' }));
    expect(write).toHaveBeenLastCalledWith(64);
    fireEvent.input(screen.getByRole('slider', { name: 'Cap' }), { target: { value: '72' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Cap' }));
    expect(write).toHaveBeenLastCalledWith(Infinity);
  });
});
