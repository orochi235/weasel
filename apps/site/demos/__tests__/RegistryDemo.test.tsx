import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RegistryDemo } from '../RegistryDemo';

describe('RegistryDemo', () => {
  it('starts over after an unmount, rather than keeping the last visit\'s entries', () => {
    const first = render(<RegistryDemo />);
    fireEvent.click(screen.getByRole('button', { name: 'push as plugin' }));
    expect(screen.getByRole('cell', { name: 'plugin' })).toBeTruthy();
    first.unmount();
    render(<RegistryDemo />);
    expect(screen.queryByRole('cell', { name: 'plugin' })).toBeNull();
    expect(screen.getAllByRole('cell', { name: 'kit (fallback)' })).toHaveLength(3);
  });

  it('brings back what a push covered, and not what a set replaced', () => {
    render(<RegistryDemo />);
    const pen = () => screen.queryByRole('row', { name: /^pen/ });
    const releaseLive = () => fireEvent.click(within(pen()!).getAllByRole('button', { name: 'release' })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'push as plugin' }));
    releaseLive();
    expect(within(pen()!).getByText('crosshair')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'set as app' }));
    releaseLive();
    expect(pen()).toBeNull();
  });

  it('gives each mounted copy a registry of its own', () => {
    const a = render(<RegistryDemo />);
    const b = render(<RegistryDemo />);
    fireEvent.click(within(a.container).getByRole('button', { name: 'push as plugin' }));
    expect(within(a.container).getByRole('cell', { name: 'plugin' })).toBeTruthy();
    expect(within(b.container).queryByRole('cell', { name: 'plugin' })).toBeNull();
  });
});
