import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox, ComboBoxItem } from './ComboBox';
import listbox from '../Select/listbox.module.css';

const OPTIONS = [
  { value: 'r' as const, label: 'Red' },
  { value: 'g' as const, label: 'Green' },
  { value: 'b' as const, label: 'Blue' },
];

describe('ComboBox', () => {
  it('renders a combobox-role input', () => {
    render(<ComboBox label="Color" options={OPTIONS} placeholder="Pick" />);
    const input = screen.getByRole('combobox') as HTMLInputElement;
    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(input.placeholder).toBe('Pick');
  });

  it('renders the open button', () => {
    render(<ComboBox label="Color" options={OPTIONS} />);
    expect(screen.getByRole('button', { name: /Show options/ })).toBeTruthy();
  });

  it('shows the current selection as the input value', () => {
    render(<ComboBox label="Color" options={OPTIONS} defaultSelectedKey="g" />);
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Green');
  });

  it('clears the input when a controlled selectedKey goes null', () => {
    const { rerender } = render(
      <ComboBox label="Color" options={OPTIONS} selectedKey="g" onSelectionChange={() => {}} />,
    );
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Green');
    rerender(<ComboBox label="Color" options={OPTIONS} selectedKey={null} onSelectionChange={() => {}} />);
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('');
  });

  // Only that the sizer is there and carries every label: the CSS that turns
  // it into a width is not something jsdom resolves, and the module proxy
  // answers to any class name. The story is where the width is checked.
  it('measures itself against every option under width="fit"', () => {
    const { container } = render(
      <ComboBox label="Color" options={OPTIONS} placeholder="Pick" width="fit" />,
    );
    const sizer = container.querySelector('[aria-hidden="true"]:not(svg)');
    expect(sizer?.textContent).toBe('PickRedGreenBlue');
  });

  it('renders no sizer under the default width', () => {
    const { container } = render(<ComboBox label="Color" options={OPTIONS} placeholder="Pick" />);
    expect(container.querySelector('[aria-hidden="true"]:not(svg)')).toBeNull();
  });

  it('reads a numeric label as its option\'s text, to filter on and to fill the input', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Size" options={[{ value: 12, label: 12 }, { value: 14, label: 14 }, { value: 20, label: 20 }]} />);
    await user.tab();
    await user.keyboard('1');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['12', '14']);
    await user.click(screen.getByRole('option', { name: '14' }));
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('14');
  });

  it('supports the children form with explicit items', async () => {
    const user = userEvent.setup();
    render(
      <ComboBox label="Color">
        <ComboBoxItem id="r">Red</ComboBoxItem>
        <ComboBoxItem id="g">Green</ComboBoxItem>
      </ComboBox>,
    );
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Red', 'Green']);
  });
});

describe('ComboBox keyboard navigation', () => {
  // ComboBox leans on React Aria for every key. These assert the wiring, not
  // React Aria: each one fails if the listbox, the filter or the commit
  // channel is hooked up wrong.
  it('opens on ArrowDown and moves the active option with the arrows', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Color" options={OPTIONS} />);
    const input = screen.getByRole('combobox');

    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(await screen.findByRole('listbox')).toBeTruthy();

    const active = () => input.getAttribute('aria-activedescendant');
    const first = active();
    expect(first).toBeTruthy();
    await user.keyboard('{ArrowDown}');
    expect(active()).not.toBe(first);
    await user.keyboard('{ArrowUp}');
    expect(active()).toBe(first);
  });

  it('commits the active option on Enter', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Color" options={OPTIONS} onCommit={onCommit} />);

    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onCommit).toHaveBeenCalledWith({ source: 'option', key: 'g' });
  });

  it('commits nothing on a blur that puts a controlled selection\'s text back', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    function Controlled() {
      const [text, setText] = useState('Red');
      const [key, setKey] = useState<'r' | 'g' | 'b' | null>('r');
      return (
        <>
          <ComboBox label="Color" options={OPTIONS} selectedKey={key} inputValue={text} onInputChange={setText}
            onSelectionChange={(k) => { setKey(k); setText(OPTIONS.find((o) => o.value === k)?.label ?? ''); }}
            onCommit={onCommit} />
          <button type="button">elsewhere</button>
        </>
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('xy');
    await user.click(screen.getByRole('button', { name: 'elsewhere' }));
    expect(onCommit).not.toHaveBeenCalled();
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Red');
  });

  it('commits nothing on an Escape that puts a controlled selection\'s text back', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    function Controlled() {
      const [text, setText] = useState('Red');
      const [key, setKey] = useState<'r' | 'g' | 'b' | null>('r');
      return (
        <ComboBox label="Color" options={OPTIONS} selectedKey={key} inputValue={text} onInputChange={setText}
          onSelectionChange={(k) => { setKey(k); setText(OPTIONS.find((o) => o.value === k)?.label ?? ''); }}
          onCommit={onCommit} />
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('xy{Escape}');
    expect(onCommit).not.toHaveBeenCalled();
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Red');
  });

  it('commits the already-selected option again on Enter', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Color" options={OPTIONS} defaultSelectedKey="g" onCommit={onCommit} />);

    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await screen.findByRole('option', { name: 'Green' });
    const input = screen.getByRole('combobox');
    const focused = input.getAttribute('aria-activedescendant');
    expect(document.getElementById(focused!)?.textContent).toBe('Green');
    await user.keyboard('{Enter}');
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({ source: 'option', key: 'g' });
  });

  it('commits the already-selected option again on a click', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Color" options={OPTIONS} defaultSelectedKey="g" onCommit={onCommit} />);

    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await user.click(await screen.findByRole('option', { name: 'Green' }));
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({ source: 'option', key: 'g' });
  });

  it('commits a picked option on click', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Color" options={OPTIONS} onCommit={onCommit} />);

    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await user.click(await screen.findByRole('option', { name: 'Blue' }));
    expect(onCommit).toHaveBeenCalledWith({ source: 'option', key: 'b' });
  });

  it('commits unmatched text on Enter when custom values are allowed', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Part" options={OPTIONS} allowsCustomValue onCommit={onCommit} />);

    await user.tab();
    await user.keyboard('3001{Enter}');
    expect(onCommit).toHaveBeenCalledWith({ source: 'text', text: '3001' });
  });

  it('leaves Safari\'s composition-ending Enter, keyCode 229, to the input method', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Part" options={OPTIONS} allowsCustomValue onCommit={onCommit} />);

    await user.tab();
    await user.keyboard('3001');
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter', keyCode: 229 });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits text that is an option\'s own label as text when no option is highlighted', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Color" options={OPTIONS} allowsCustomValue onCommit={onCommit} />);

    await user.tab();
    await user.keyboard('Green{Enter}');
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({ source: 'text', text: 'Green' });
  });

  it('commits no text when custom values are not allowed, since the input discards it', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Part" options={OPTIONS} onCommit={onCommit} />);

    await user.tab();
    await user.keyboard('3001{Enter}');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('does not commit text as an option when one is highlighted', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Color" options={OPTIONS} allowsCustomValue onCommit={onCommit} />);

    await user.tab();
    await user.keyboard('Re{ArrowDown}{Enter}');
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({ source: 'option', key: 'r' });
  });
});

describe('ComboBox async surface', () => {
  it('filters with a locale substring match by default', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Color" options={OPTIONS} />);

    await user.tab();
    await user.keyboard('re');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Red', 'Green']);
  });

  it('shows every option under filter="none", whatever is typed', async () => {
    // The point of the mode: a server already ranked these, and a second
    // client-side pass would drop rows that do not contain the query.
    const user = userEvent.setup();
    render(<ComboBox label="Color" options={OPTIONS} filter="none" />);

    await user.tab();
    await user.keyboard('zzz');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Red',
      'Green',
      'Blue',
    ]);
  });

  it('accepts a predicate as the filter', async () => {
    const user = userEvent.setup();
    render(
      <ComboBox
        label="Color"
        options={OPTIONS}
        filter={(textValue) => textValue.startsWith('B')}
      />,
    );

    await user.tab();
    await user.keyboard('e');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Blue']);
  });

  it('keeps the popover open on an empty collection under filter="none"', async () => {
    // Without allowsEmptyCollection React Aria closes instead, so emptyLabel
    // can never be seen on a query whose results have not arrived.
    const user = userEvent.setup();
    render(<ComboBox label="Part" options={[]} filter="none" emptyLabel="No parts" />);

    await user.tab();
    await user.keyboard('300');
    expect(await screen.findByText('No parts')).toBeTruthy();
  });

  it('honors an explicit empty-collection setting with server filtering', async () => {
    const user = userEvent.setup();
    const at = (options: typeof OPTIONS) => (
      <ComboBox label="Part" options={options} filter="none" allowsEmptyCollection={false} emptyLabel="No parts" />
    );
    const { rerender } = render(at(OPTIONS));
    await user.tab();
    await user.keyboard('br');
    await screen.findByRole('listbox');
    rerender(at([]));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.queryByText('No parts')).toBeNull();
  });

  it('claims no empty result while the first load is in flight', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Part" options={[]} filter="none" emptyLabel="No parts" loading />);

    await user.tab();
    await user.keyboard('300');
    expect(await screen.findByRole('listbox')).toBeTruthy();
    expect(screen.queryByText('No parts')).toBeNull();
  });

  it('marks the field pending while loading', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ComboBox label="Part" options={OPTIONS} filter="none" loading />);
    await user.tab();
    await user.keyboard('3');
    expect(screen.getByRole('combobox').getAttribute('aria-busy')).toBe('true');

    rerender(<ComboBox label="Part" options={OPTIONS} filter="none" />);
    expect(screen.getByRole('combobox').getAttribute('aria-busy')).toBeNull();
  });

  it('keeps stale options arrowable while loading', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Part" options={OPTIONS} filter="none" loading />);

    await user.tab();
    await user.keyboard('{ArrowDown}');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('combobox').getAttribute('aria-activedescendant')).toBeTruthy();
  });

  it('shows the error row instead of the empty state when a load fails', async () => {
    const user = userEvent.setup();
    render(
      <ComboBox
        label="Part"
        options={[]}
        filter="none"
        emptyLabel="No parts"
        loadError={new Error('offline')}
        errorLabel="Couldn't load parts"
      />,
    );

    await user.tab();
    await user.keyboard('300');
    expect(await screen.findByText("Couldn't load parts")).toBeTruthy();
    expect(screen.queryByText('No parts')).toBeNull();
  });

  it('keeps the popover open on a failed load under the default filter, so the error row shows', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Part" options={[]} emptyLabel="No parts" loadError={new Error('offline')} errorLabel="Couldn't load parts" />);

    await user.tab();
    await user.keyboard('300');
    expect(await screen.findByText("Couldn't load parts")).toBeTruthy();
    expect(screen.queryByText('No parts')).toBeNull();
  });

  it('shows the error row above stale options when a load fails and the last rows stay', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Part" options={OPTIONS} filter="none" loadError={new Error('offline')} errorLabel="Couldn't load parts" />);

    await user.tab();
    await user.keyboard('{ArrowDown}');
    await screen.findByRole('listbox');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('alert').textContent).toBe("Couldn't load parts");
  });

  it('keeps the selected option\'s text on a blur once the options no longer hold it', async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();
    function Server() {
      const [text, setText] = useState('');
      // Searches by code: a label put back as the query finds nothing.
      const options = /^\d*$/.test(text) ? [{ value: '3001', label: '3001 — Brick 2 x 4' }] : [];
      return (
        <>
          <ComboBox label="Part" filter="none" options={options} inputValue={text} onInputChange={setText} onSelectionChange={onSelectionChange} />
          <button type="button">next</button>
        </>
      );
    }
    render(<Server />);
    const input = screen.getByRole('combobox') as HTMLInputElement;
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await user.click(await screen.findByRole('option', { name: '3001 — Brick 2 x 4' }));
    expect(onSelectionChange).toHaveBeenLastCalledWith('3001');
    expect(input.value).toBe('3001 — Brick 2 x 4');
    await user.click(input);
    await user.click(screen.getByRole('button', { name: 'next' }));
    expect(input.value).toBe('3001 — Brick 2 x 4');
    expect(onSelectionChange).toHaveBeenLastCalledWith('3001');
  });

  it('opens on a load that fails after the user stops typing, under the default filter', async () => {
    const user = userEvent.setup();
    const at = (loadError: unknown) => (
      <ComboBox label="Part" options={[]} loading={loadError === null} loadError={loadError} errorLabel="Couldn't load parts" />
    );
    const { rerender } = render(at(null));
    await user.tab();
    await user.keyboard('br');
    expect(screen.queryByRole('listbox')).toBeNull();
    rerender(at(new Error('offline')));
    expect(await screen.findByText("Couldn't load parts")).toBeTruthy();
  });

  it('draws the error row on the same surface as the list, not on the page behind the popover', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Part" options={OPTIONS} filter="none" loadError={new Error('offline')} />);

    await user.tab();
    await user.keyboard('{ArrowDown}');
    const list = await screen.findByRole('listbox');
    const panel = screen.getByRole('alert').parentElement!;
    expect(panel).toHaveClass(listbox.panel);
    expect(panel).toContainElement(list);
    expect(list).not.toHaveClass(listbox.panel);
  });
});
