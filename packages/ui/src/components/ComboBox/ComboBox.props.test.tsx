import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox, ComboBoxItem } from './ComboBox';
import { Select, SelectItem } from '../Select';

const OPTIONS = [
  { value: 'r' as const, label: 'Red' },
  { value: 'g' as const, label: 'Green' },
];

describe('ComboBox and React Aria\'s own props', () => {
  it('filters with React Aria\'s defaultFilter when no filter is given', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Color" options={OPTIONS} defaultFilter={(label, query) => label.toLowerCase().startsWith(query)} />);
    await user.tab();
    await user.keyboard('g');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Green']);
  });

  it('shows a failed load\'s error on an empty collection even with allowsEmptyCollection off', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Part" options={[]} allowsEmptyCollection={false} loadError={new Error('offline')} errorLabel="Couldn't load parts" />);
    await user.tab();
    await user.keyboard('300');
    expect(await screen.findByText("Couldn't load parts")).toBeTruthy();
  });

  it('takes none of React Aria\'s collection or value props, which it cannot honor', async () => {
    const user = userEvent.setup();
    // @ts-expect-error `items` is not a ComboBox prop: rows come from `options` or `children`.
    const typedItems = <ComboBox label="Color" options={OPTIONS} items={OPTIONS} />;
    // @ts-expect-error `value` is not a ComboBox prop: `selectedKey` is.
    const typedValue = <ComboBox label="Color" options={OPTIONS} value="g" />;
    void typedItems;
    void typedValue;
    const untyped = { items: [], defaultItems: [], value: 'g', onChange: vi.fn(), selectionMode: 'multiple' } as object;
    render(<ComboBox label="Color" options={OPTIONS} selectedKey="r" {...untyped} />);
    const input = screen.getByRole('combobox') as HTMLInputElement;
    expect(input.value).toBe('Red');
    await user.clear(input);
    await user.keyboard('gr');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Green']);
  });

  it('takes its rows from options or children, never both, and draws the options if an untyped caller gives both', async () => {
    const user = userEvent.setup();
    const other = <ComboBoxItem id="other">Other…</ComboBoxItem>;
    // @ts-expect-error a ComboBox's rows come from `options` or `children`, not both.
    const both = <ComboBox label="Color" options={OPTIONS}>{other}</ComboBox>;
    // @ts-expect-error a Select's rows come from `options` or `children`, not both.
    const select = <Select label="Color" options={OPTIONS}><SelectItem id="other">Other…</SelectItem></Select>;
    void both;
    void select;
    render(<ComboBox label="Color" {...({ options: OPTIONS, children: other } as object)} />);
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Red', 'Green']);
  });

  it('asks a rich label for the text its input shows, and filters and fills the input with it', async () => {
    const user = userEvent.setup();
    // @ts-expect-error an option whose label is not text needs a `textValue`.
    const bare = <ComboBox label="Part" options={[{ value: 'a', label: <b>Alpha</b> }]} />;
    // @ts-expect-error a row whose children are not text needs a `textValue`.
    const item = <ComboBoxItem id="a"><b>Alpha</b></ComboBoxItem>;
    // @ts-expect-error Select options with rich labels need textValue for search.
    void <Select options={[{ value: 'a', label: <b>Alpha</b> }]} />;
    // @ts-expect-error SelectItem also requires search text for rich children.
    void <SelectItem id="a"><b>Alpha</b></SelectItem>;
    void bare;
    void item;
    // @ts-expect-error Select uses the same text requirement for rich options.
    const select = <Select label="Part" options={[{ value: 'a', label: <b>Alpha</b> }]} />;
    // @ts-expect-error Rich SelectItem children also need text for keyboard search.
    const selectItem = <SelectItem id="a"><b>Alpha</b></SelectItem>;
    void select;
    void selectItem;
    const onSelectionChange = vi.fn();
    render(<ComboBox label="Part" options={[{ value: 'a', label: <b>Alpha</b>, textValue: 'Alpha' }, { value: 2, label: 2 }]} onSelectionChange={onSelectionChange} />);
    const input = screen.getByRole('combobox') as HTMLInputElement;
    await user.click(input);
    await user.keyboard('Al');
    await user.click(await screen.findByRole('option', { name: 'Alpha' }));
    expect(onSelectionChange).toHaveBeenCalledWith('a');
    expect(input.value).toBe('Alpha');
  });

  it('throws on a number value beside the string of its digits, which React Aria keys as one row', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ComboBox<number | string> label="Part" options={[{ value: 1, label: 'One' }, { value: '1', label: 'One, as text' }]} />))
      .toThrow(/ComboBox has two options whose values read "1"/);
    vi.restoreAllMocks();
  });
});
