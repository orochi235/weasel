import { describe, it, expect, vi, beforeAll } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import type { Band } from '@weasel-js/quantity';
import { BandEditor } from './BandEditor';

const BANDS: Band<string>[] = [{ from: 0, data: 'a' }, { from: 20, data: 'b' }, { from: 60, data: 'c' }];

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 40, width: 400, height: 40, toJSON: () => {} } as DOMRect;
  };
});

describe('a selection past the last band', () => {
  it('splits nothing on s', () => {
    const onChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" selectedIndex={5} onChange={onChange} />,
    );
    expect(() => fireEvent.keyDown(container.querySelector('[role="group"]')!, { key: 's' })).not.toThrow();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('l with a selection past the last band', () => {
  it('sends no onChange, since it locks nothing', () => {
    const onChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" selectedIndex={5} onChange={onChange} onRangeChange={vi.fn()} />,
    );
    fireEvent.keyDown(container.querySelector('[role="group"]')!, { key: 'l' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Backspace, the Mac delete key', () => {
  it('merges the selected band as Delete does', () => {
    const onChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" selectedIndex={1} onChange={onChange} />,
    );
    fireEvent.keyDown(container.querySelector('[data-band-index="1"]')!, { key: 'Backspace' });
    expect(onChange).toHaveBeenCalledWith([{ from: 0, data: 'a' }, { from: 60, data: 'c' }]);
  });
});

describe('a press on an unselected band', () => {
  it('asks for the selection once, though the focus that follows reads the same render', () => {
    const onSelectionChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" selectedIndex={0} onSelectionChange={onSelectionChange} onChange={vi.fn()} />,
    );
    const band = container.querySelector<HTMLElement>('[data-band-index="2"]')!;
    fireEvent.pointerDown(band, { button: 0 });
    fireEvent.focus(band);
    expect(onSelectionChange.mock.calls).toEqual([[2]]);
  });
});

describe('a band button activated with no press or focus first', () => {
  it('selects the band, as assistive technology invoking it expects', () => {
    const onSelectionChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" selectedIndex={0} onSelectionChange={onSelectionChange} onChange={vi.fn()} />,
    );
    fireEvent.click(container.querySelector('[data-band-index="2"]')!);
    expect(onSelectionChange.mock.calls).toEqual([[2]]);
  });

  it('selects nothing while disabled', () => {
    const onSelectionChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" disabled selectedIndex={0} onSelectionChange={onSelectionChange} onChange={vi.fn()} />,
    );
    fireEvent.click(container.querySelector('[data-band-index="2"]')!);
    expect(onSelectionChange).not.toHaveBeenCalled();
  });
});

/** Four bands, both value and selection kept by the caller. */
function SplitEditor({ onChange }: { onChange: (next: Band<string>[]) => void }) {
  const [value, setValue] = useState<Band<string>[]>([...BANDS, { from: 80, data: 'd' }]);
  const [selected, setSelected] = useState<number>(0);
  return (
    <BandEditor
      value={value} min={0} max={100} scale="linear" selectedIndex={selected} onSelectionChange={setSelected}
      onChange={(next) => { onChange(next); setValue(next); }}
    />
  );
}

describe('a ruler split left of the focused band', () => {
  it('moves focus with the selection to the band\'s new slot', () => {
    const onChange = vi.fn();
    const { container } = render(<SplitEditor onChange={onChange} />);
    const slot = (i: number) => container.querySelector<HTMLElement>(`[data-band-index="${i}"]`)!;
    act(() => { slot(2).focus(); });
    expect(slot(2).getAttribute('aria-pressed')).toBe('true');
    // Inside band 0, which runs 0…20 on the 400px track.
    fireEvent.pointerDown(container.querySelector('[data-band-ruler]')!, { clientX: 40, clientY: 5, button: 0 });
    fireEvent.pointerUp(container.querySelector('[data-band-ruler]')!, { clientX: 40, clientY: 5, button: 0 });
    expect(onChange).toHaveBeenCalledOnce();
    expect(slot(3).getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(slot(3));
  });
});

describe('a selection the caller does not hold', () => {
  it('is kept by the editor, so a clicked band draws selected and x merges it', () => {
    const onChange = vi.fn();
    const onSelectionChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" onChange={onChange} onSelectionChange={onSelectionChange} />,
    );
    const band = container.querySelector<HTMLElement>('[data-band-index="1"]')!;
    fireEvent.pointerDown(band, { button: 0 });
    fireEvent.pointerUp(band, { button: 0 });
    expect(onSelectionChange).toHaveBeenCalledWith(1);
    expect(band.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(band, { key: 'x' });
    expect(onChange).toHaveBeenCalledWith([{ from: 0, data: 'a' }, { from: 60, data: 'c' }]);
  });
});

describe('a keyboard merge inside a shadow root', () => {
  it('moves focus to the absorbing band, as it does in the document', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const container = shadow.appendChild(document.createElement('div'));
    render(<SplitEditor onChange={vi.fn()} />, { container });
    const slot = (i: number) => shadow.querySelector<HTMLElement>(`[data-band-index="${i}"]`)!;
    act(() => { slot(2).focus(); });
    expect(shadow.activeElement).toBe(slot(2));
    fireEvent.keyDown(slot(2), { key: 'x' });
    expect(shadow.activeElement).toBe(slot(1));
    host.remove();
  });
});
