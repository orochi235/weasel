import { describe, expect, it, vi } from 'vitest';
import { useContext, useState, type ReactNode } from 'react';
import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBoxStateContext } from 'react-aria-components';
import { ComboBox } from './ComboBox';
import { picksOption } from './comboBoxFrame';

const OPTIONS = [
  { value: 'r' as const, label: 'Red' },
  { value: 'g' as const, label: 'Green' },
  { value: 'b' as const, label: 'Blue' },
];

type Color = 'r' | 'g' | 'b';

/** `selectedKey` and `inputValue` both controlled, with Red selected. */
function Controlled({ onCommit }: { onCommit: (c: unknown) => void }) {
  const [text, setText] = useState('Red');
  const [key, setKey] = useState<Color | null>('r');
  return (
    <>
      <ComboBox label="Color" options={OPTIONS} selectedKey={key} inputValue={text} onInputChange={setText}
        onSelectionChange={(k) => { setKey(k); setText(OPTIONS.find((o) => o.value === k)?.label ?? ''); }}
        onCommit={onCommit} />
      <button type="button">next</button>
    </>
  );
}

describe('Tab in a ComboBox', () => {
  it('commits nothing when no option is highlighted and a controlled selection\'s text goes back', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Controlled onCommit={onCommit} />);
    await user.click(screen.getByRole('combobox'));
    await user.clear(screen.getByRole('combobox'));
    await user.keyboard('re');
    expect(await screen.findByRole('listbox')).toBeTruthy();
    await user.tab();
    expect(onCommit).not.toHaveBeenCalled();
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Red');
  });

  it('commits the highlighted option', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Controlled onCommit={onCommit} />);
    await user.click(screen.getByRole('combobox'));
    await user.clear(screen.getByRole('combobox'));
    await user.keyboard('bl{ArrowDown}');
    await user.tab();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({ source: 'option', key: 'b' });
  });

  it('commits the already-selected option again, as Enter does', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<><ComboBox label="Color" options={OPTIONS} defaultSelectedKey="g" onCommit={onCommit} /><button type="button">next</button></>);
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await screen.findByRole('option', { name: 'Green' });
    await user.tab();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({ source: 'option', key: 'g' });
  });
});

it.each(['Enter', 'Tab'])('refuses %s on a selected row that became disabled', async (key) => {
  const user = userEvent.setup();
  const onCommit = vi.fn();
  const at = (disabledKeys: string[]) => (
    <><ComboBox label="Color" options={OPTIONS} defaultSelectedKey="g" onCommit={onCommit} disabledKeys={disabledKeys} />
      <button type="button">next</button></>
  );
  const { rerender } = render(at([]));
  await user.click(screen.getByRole('button', { name: /Show options/ }));
  const row = await screen.findByRole('option', { name: 'Green' });
  expect(screen.getByRole('combobox')).toHaveAttribute('aria-activedescendant', row.id);
  rerender(at(['g']));
  await user.keyboard(`{${key}}`);
  expect(onCommit).not.toHaveBeenCalled();
  expect(screen.getByRole('combobox')).toHaveValue('Green');
});

it('refuses a press on a row whose key the collection disables', () => {
  function Wrapper({ children }: { children: ReactNode }) {
    return <ComboBox label={children} options={OPTIONS} disabledKeys={['g']} />;
  }
  const { result } = renderHook(() => useContext(ComboBoxStateContext), { wrapper: Wrapper });
  expect(result.current?.disabledKeys.has('g')).toBe(true);
  expect(picksOption(result.current, false, 'g')).toBe(false);
  expect(picksOption(result.current, false, 'b')).toBe(true);
});
