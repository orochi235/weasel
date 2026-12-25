import { act, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { TokenPanel } from './TokenPanel';
import { inferTokenType, type TokenCategory, type TokenEntry } from './tokenTypes';

let write!: (next: (was: readonly TokenEntry[]) => readonly TokenEntry[]) => void;

/** A host that keeps what it is told, reading each value's type off its text when `infers`. */
function Live({ start, infers = false, categorize }: { start: readonly TokenEntry[]; infers?: boolean; categorize?: (t: TokenEntry) => TokenCategory }) {
  const [tokens, setTokens] = useState(start);
  write = (next) => act(() => setTokens(next));
  return (
    <TokenPanel
      categorize={categorize}
      tokens={tokens.map((t) => (infers ? { ...t, type: inferTokenType(t.value) } : t))}
      onChange={([change]) => setTokens((was) => was.map((t) => (t.name === change?.name ? { ...t, value: change.value ?? '' } : t)))}
    />
  );
}

const group = (type: string, ...values: string[]): TokenEntry[] => values.map((value, i) => ({ name: `--g-${i}`, type, group: 'g', value }));
const field = (i: number) => screen.getByRole('textbox', { name: `--g-${i} value` });
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

describe('a token group while one of its fields is edited', () => {
  it('stays rows until focus leaves them, though a typed value would make it a scale', () => {
    renderWithIcons(<Live start={group('dimension', '4px', '8px', 'calc(1rem + 2px)')} />);
    const input = field(2);
    act(() => input.focus());
    type(input, '1');
    type(input, '12px');
    expect(field(2)).toBe(input);
    expect(input).toHaveFocus();
    act(() => field(1).focus());
    expect(field(1)).toHaveFocus();
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
    act(() => field(1).blur());
    expect(screen.getAllByRole('slider')).toHaveLength(3);
  });

  it('stays a family while its picked color is typed through text that is none', () => {
    renderWithIcons(<Live infers start={group('color', '#111111', '#222222', '#333333')} />);
    fireEvent.click(screen.getByRole('button', { name: '--g-1' }));
    const input = field(1);
    act(() => input.focus());
    type(input, '#4');
    expect(field(1)).toBe(input);
    expect(input).toHaveFocus();
    expect(screen.queryByRole('region', { name: 'Other' })).toBeNull();
    type(input, '#444444');
    act(() => input.blur());
    expect(screen.getByRole('button', { name: '--g-1' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('stays in its section while a field of its scale commits a value that files it in another', () => {
    const bySize = (t: TokenEntry) => ((Number.parseFloat(t.value) || 0) >= 16 ? 'type' : 'size');
    renderWithIcons(<Live categorize={bySize} start={group('dimension', '4px', '8px', '15px')} />);
    const input = field(2);
    act(() => input.focus());
    type(input, '16');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(field(2)).toBe(input);
    expect(input).toHaveFocus();
    expect(screen.queryByRole('region', { name: 'Type' })).toBeNull();
    act(() => input.blur());
    expect(within(screen.getByRole('region', { name: 'Type' })).getByRole('textbox', { name: '--g-2 value' })).toBeInTheDocument();
  });

  it('stays a family while a surviving swatch is focused, though too few colors are left for one', () => {
    renderWithIcons(<Live start={group('color', '#111111', '#222222', '#333333')} />);
    fireEvent.click(screen.getByRole('button', { name: '--g-1' }));
    const input = field(1);
    act(() => input.focus());
    write((was) => was.filter((t) => t.name !== '--g-2'));
    expect(field(1)).toBe(input);
    expect(screen.getByRole('button', { name: '--g-1' })).toHaveAttribute('aria-pressed', 'true');
    act(() => input.blur());
    expect(screen.queryByRole('button', { name: '--g-1' })).toBeNull();
  });

  it('stays a scale while a surviving step is focused, though too few sizes are left for one', () => {
    renderWithIcons(<Live start={group('dimension', '4px', '8px', '16px')} />);
    const input = field(1);
    act(() => input.focus());
    write((was) => was.filter((t) => t.name !== '--g-2'));
    expect(field(1)).toBe(input);
    expect(screen.getAllByRole('slider')).toHaveLength(2);
    act(() => input.blur());
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
  });

  it('keeps its focused field when the window loses focus', () => {
    renderWithIcons(<Live start={group('dimension', '4px', '8px', '')} />);
    const input = field(2);
    act(() => input.focus());
    type(input, '12px');
    // The window's blur leaves the element active.
    fireEvent.focusOut(input);
    expect(field(2)).toBe(input);
  });

  it('is arranged again once its focused row is removed', () => {
    renderWithIcons(<Live start={group('dimension', '4px', '8px', '', '')} />);
    act(() => field(3).focus());
    write((was) => was.slice(0, 3).map((t) => ({ ...t, value: '16px' })));
    expect(screen.getAllByRole('slider')).toHaveLength(3);
  });

  it('opens a value as a number after its focused text editor was replaced', () => {
    renderWithIcons(<Live start={group('dimension', 'calc(1rem + 2px)')} />);
    act(() => field(0).focus());
    write((was) => was.map((t) => ({ ...t, type: 'fontWeight', value: '400' })));
    write((was) => was.map((t) => ({ ...t, type: 'dimension', value: '12px' })));
    expect(field(0)).toHaveValue('12');
  });
});
