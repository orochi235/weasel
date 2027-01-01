import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefsForm } from '../form/PrefsForm';

afterEach(cleanup);

const SCHEMA: PrefGroup = {
  name: 'Settings',
  children: { one: { name: 'One', children: { a: { kind: 'boolean', name: 'Alpha', description: '', default: false } } } },
};

const width = (): string => (screen.getByRole('separator', { name: 'Resize sections' }).parentElement as HTMLElement)
  .style.getPropertyValue('--wzl-prefs-rail-width');

describe('a resizable rail', () => {
  it.each([[90, 'ArrowRight', 91], [400, 'ArrowLeft', 399]] as const)(
    'steps from a supplied width of %d', (initial, key, next) => {
      const onRailWidthChange = vi.fn();
      render(<PrefsForm schema={SCHEMA} layout="rail" resizableRail railWidth={initial}
        onRailWidthChange={onRailWidthChange} onChange={() => {}} />);
      const handle = screen.getByRole('separator', { name: 'Resize sections' });
      expect(handle).toHaveAttribute('aria-valuenow', String(initial));
      fireEvent.keyDown(handle, { key });
      expect(onRailWidthChange).toHaveBeenCalledWith(next);
    },
  );

  it('starts at the width its owner kept, and hands each settled drag back to keep', () => {
    const onRailWidthChange = vi.fn();
    render(<PrefsForm schema={SCHEMA} layout="rail" resizableRail railWidth={300} onRailWidthChange={onRailWidthChange} onChange={() => {}} />);
    expect(width()).toBe('300px');
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Resize sections' }), { key: 'End' });
    expect(onRailWidthChange).toHaveBeenCalledWith(360);
    expect(width()).toBe('360px');
  });

  it('follows a new width from its owner over the last drag', () => {
    const { rerender } = render(<PrefsForm schema={SCHEMA} layout="rail" resizableRail railWidth={300} onChange={() => {}} />);
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Resize sections' }), { key: 'Home' });
    expect(width()).toBe('120px');
    rerender(<PrefsForm schema={SCHEMA} layout="rail" resizableRail railWidth={200} onChange={() => {}} />);
    expect(width()).toBe('200px');
  });

  it('keeps the width its owner asked for when a drag is given up', () => {
    const onRailWidthChange = vi.fn();
    render(<PrefsForm schema={SCHEMA} layout="rail" resizableRail railWidth={500} onRailWidthChange={onRailWidthChange} onChange={() => {}} />);
    const handle = screen.getByRole('separator', { name: 'Resize sections' });
    expect(handle).toHaveAttribute('aria-valuenow', '500');
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 500 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 300 });
    expect(width()).toBe('300px');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(width()).toBe('500px');
    expect(onRailWidthChange).not.toHaveBeenCalled();
  });

  it('grows toward the pane in a right-to-left form, by the pointer and by the arrows', () => {
    const onRailWidthChange = vi.fn();
    render(<div dir="rtl"><PrefsForm schema={SCHEMA} layout="rail" resizableRail railWidth={200} onRailWidthChange={onRailWidthChange} onChange={() => {}} /></div>);
    const handle = screen.getByRole('separator', { name: 'Resize sections' });
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(width()).toBe('201px');
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 600 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 550 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 550 });
    expect(onRailWidthChange).toHaveBeenLastCalledWith(251);
  });
});
