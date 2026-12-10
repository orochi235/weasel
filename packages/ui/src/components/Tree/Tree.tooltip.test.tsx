import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Tree, type TreeNode } from './Tree';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NODES: readonly TreeNode[] = [
  { id: 'grid', label: 'Show grid', tooltip: 'Draw the grid.' },
  { id: 'snap', label: 'Snap' },
];

const row = (name: string) => screen.getByRole('treeitem', { name }).firstElementChild!;
const rest = () => act(() => { vi.advanceTimersByTime(300); });

describe('Tree row tooltips', () => {
  it('opens a row\'s tooltip once the pointer has rested on it, and closes it when the pointer leaves', () => {
    render(<Tree aria-label="Prefs" nodes={NODES} />);
    fireEvent.pointerEnter(row('Show grid'));
    expect(screen.queryByRole('tooltip')).toBeNull();
    rest();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Draw the grid.');
    fireEvent.pointerLeave(row('Show grid'));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('opens nothing for a row the pointer left before the rest was up, or one with no tooltip', () => {
    render(<Tree aria-label="Prefs" nodes={NODES} />);
    fireEvent.pointerEnter(row('Show grid'));
    fireEvent.pointerLeave(row('Show grid'));
    fireEvent.pointerEnter(row('Snap'));
    rest();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('closes the tooltip on a press', () => {
    render(<Tree aria-label="Prefs" nodes={NODES} />);
    fireEvent.pointerEnter(row('Show grid'));
    rest();
    fireEvent.pointerDown(row('Show grid'));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('opens no tooltip on a row that left under the pointer and came back as a new element', () => {
    const { rerender } = render(<Tree aria-label="Prefs" nodes={NODES} />);
    fireEvent.pointerEnter(row('Show grid'));
    rest();
    rerender(<Tree aria-label="Prefs" nodes={NODES.slice(1)} />);
    rerender(<Tree aria-label="Prefs" nodes={NODES} />);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('opens no tooltip when the row the pointer rested on leaves before the rest is up', () => {
    const { rerender } = render(<Tree aria-label="Prefs" nodes={NODES} />);
    fireEvent.pointerEnter(row('Show grid'));
    rerender(<Tree aria-label="Prefs" nodes={NODES.slice(1)} />);
    rest();
    rerender(<Tree aria-label="Prefs" nodes={NODES} />);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('keeps the tooltip the pointer opened on one row when focus leaves another', () => {
    render(<Tree aria-label="Prefs" nodes={NODES} />);
    const snap = screen.getByRole('treeitem', { name: 'Snap' });
    act(() => snap.focus());
    fireEvent.pointerEnter(row('Show grid'));
    rest();
    act(() => snap.blur());
    expect(screen.getByRole('tooltip')).toHaveTextContent('Draw the grid.');
  });

  it('gives the item a string tooltip as its description', () => {
    render(<Tree aria-label="Prefs" nodes={NODES} />);
    expect(screen.getByRole('treeitem', { name: 'Show grid' })).toHaveAttribute('aria-description', 'Draw the grid.');
    expect(screen.getByRole('treeitem', { name: 'Snap' })).not.toHaveAttribute('aria-description');
  });
});
