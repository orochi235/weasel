import { describe, it, expect } from 'vitest';
import { act, render, fireEvent, screen } from '@testing-library/react';
import { CloseRemovingRows } from './Button.close.stories';

describe('the CloseRemovingRows story', () => {
  it('keeps focus in the list as rows are removed by keyboard', () => {
    render(<>{CloseRemovingRows.render!({} as never, {} as never)}</>);
    const remove = (name: string) => {
      const button = screen.getByRole('button', { name: `Remove ${name}` });
      act(() => button.focus());
      fireEvent.click(button);
    };
    remove('Drop shadow');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Blur' }));
    remove('Blur');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Glow' }));
    remove('Glow');
    expect(document.activeElement).toBe(screen.getByRole('list', { name: 'Effects' }));
  });
});
