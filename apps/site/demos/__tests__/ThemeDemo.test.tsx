import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ThemeDemo } from '../ThemeDemo';

afterEach(cleanup);

const token = (name: string) => screen.getByRole('rowheader', { name }).nextElementSibling!.textContent;

describe('ThemeDemo', () => {
  it('pins the whole accent ramp, so the hover shade follows the picked accent too', () => {
    render(<ThemeDemo />);
    expect(token('--wzl-accent')).toBe('#e0457b');
    expect(token('--wzl-accent-hover')).toContain('#e0457b');
  });

  it('resolves its tokens again when the mode changes', () => {
    const { container } = render(<ThemeDemo />);
    expect(container.querySelector('[data-wzl-mode="light"]')).not.toBeNull();
    const light = token('--wzl-surface');
    fireEvent.click(screen.getByRole('radio', { name: 'dark' }));
    expect(container.querySelector('[data-wzl-mode="dark"]')).not.toBeNull();
    expect(token('--wzl-surface')).not.toBe(light);
  });

  it('pairs the accent with whichever on-accent label reads on it, in both modes', () => {
    render(<ThemeDemo />);
    const pick = (hex: string) => {
      const input = screen.getByLabelText('Accent');
      fireEvent.input(input, { target: { value: hex } });
      fireEvent.blur(input);
    };
    for (const mode of ['light', 'dark']) {
      fireEvent.click(screen.getByRole('radio', { name: mode }));
      pick('#ffffff');
      expect(token('--wzl-accent')).toBe('#ffffff');
      expect(token('--wzl-fg-on-accent')).toBe('#0e0f12');
      pick('#1a1f6b');
      expect(token('--wzl-fg-on-accent')).toBe('#f5f5f6');
    }
  });
});
