import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TokenField } from './TokenField';
import { renderWithIcons } from '../../testing/withIcons';

const chip = (name: string) => screen.getByRole('button', { name });
const editorText = () => screen.getByRole('dialog').querySelector('input')!;

describe('TokenField editor', () => {
  it('shows a value the host gives the open token, and edits from it', () => {
    const onChange = vi.fn();
    const at = (value: string[]) => <TokenField aria-label="Tag" value={value} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(['red']));
    fireEvent.click(chip('red'));
    rerender(at(['blue']));
    expect(editorText().value).toBe('blue');
    fireEvent.change(editorText(), { target: { value: 'blues' } });
    expect(onChange).toHaveBeenLastCalledWith(['blues']);
  });

  it('makes an emptied token empty when create accepts empty text', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={['a', 'b']} onChange={onChange} />);
    fireEvent.click(chip('b'));
    fireEvent.change(editorText(), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith(['a', '']);
  });

  it('keeps the token when create refuses the emptied text', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={['a', 'b']} onChange={onChange} create={(t) => (t === '' ? undefined : t)} />);
    fireEvent.click(chip('b'));
    fireEvent.change(editorText(), { target: { value: ' ' } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('closes when the host changes the list other than at the open token, and writes nothing', () => {
    const onChange = vi.fn();
    const at = (value: string[]) => <TokenField aria-label="Tag" value={value} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(['a', 'b', 'c']));
    fireEvent.click(chip('b'));
    rerender(at(['b', 'c']));
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(at(['b', 'c']));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('stays open while its own edits change the list', () => {
    const onChange = vi.fn();
    const at = (value: string[]) => <TokenField aria-label="Tag" value={value} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(['a', 'b', 'c']));
    fireEvent.click(chip('b'));
    fireEvent.change(editorText(), { target: { value: 'bee' } });
    rerender(at(['a', 'bee', 'c']));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(editorText().value).toBe('bee');
  });
});
