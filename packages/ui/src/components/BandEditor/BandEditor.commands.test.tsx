import { describe, it, expect, vi, beforeAll } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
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
