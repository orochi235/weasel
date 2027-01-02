import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NumberText } from './NumberText';

describe('NumberText', () => {
  it('takes nothing when its text is left unchanged, by blur or by Enter then blur', () => {
    const onCommit = vi.fn();
    render(<NumberText label="Scale" value={2} onCommit={onCommit} />);
    const box = screen.getByRole('textbox', { name: 'Scale' });
    fireEvent.focus(box);
    fireEvent.blur(box);
    fireEvent.change(box, { target: { value: ' 2 ' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.blur(box);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('takes an edited number once, by Enter then blur', () => {
    const onCommit = vi.fn();
    render(<NumberText label="Scale" value={2} onCommit={onCommit} />);
    const box = screen.getByRole('textbox', { name: 'Scale' });
    fireEvent.change(box, { target: { value: '3' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.blur(box);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(3);
  });
});
