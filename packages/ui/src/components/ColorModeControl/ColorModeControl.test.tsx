import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { ColorModeControl } from './ColorModeControl';
import { Field } from '../Field';

describe('ColorModeControl', () => {
  it('is a radiogroup named "Color mode" with Auto, Light and Dark', () => {
    renderWithIcons(<ColorModeControl value="auto" onChange={() => {}} />);
    const group = screen.getByRole('radiogroup', { name: 'Color mode' });
    const radios = group.querySelectorAll('[role="radio"]');
    expect([...radios].map((r) => r.getAttribute('aria-label'))).toEqual(['Auto', 'Light', 'Dark']);
  });

  it('takes the name of a Field around it, and keeps an aria-label of its own over it', () => {
    const { unmount } = renderWithIcons(<Field label="Appearance"><ColorModeControl value="auto" onChange={() => {}} /></Field>);
    expect(screen.getByRole('radiogroup', { name: 'Appearance' })).toBeTruthy();
    unmount();
    renderWithIcons(<Field label="Appearance"><ColorModeControl value="auto" onChange={() => {}} aria-label="Theme" /></Field>);
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeTruthy();
  });

  it('draws each segment as its mode glyph', () => {
    renderWithIcons(<ColorModeControl value="auto" onChange={() => {}} />);
    for (const name of ['Auto', 'Light', 'Dark']) {
      expect(screen.getByRole('radio', { name }).querySelector('svg')).not.toBeNull();
    }
  });

  it('checks the current preference', () => {
    renderWithIcons(<ColorModeControl value="dark" onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Dark' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'Auto' }).getAttribute('aria-checked')).toBe('false');
  });

  it('reports the chosen preference, auto included', () => {
    const onChange = vi.fn();
    renderWithIcons(<ColorModeControl value="dark" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Auto' }));
    expect(onChange).toHaveBeenCalledWith('auto');
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }));
    expect(onChange).toHaveBeenCalledWith('light');
  });

  it('takes its own accessible name and a className', () => {
    const { container } = renderWithIcons(
      <ColorModeControl value="auto" onChange={() => {}} aria-label="Theme" className="mine" />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeTruthy();
    expect(container.querySelector('.mine')).not.toBeNull();
  });
});
