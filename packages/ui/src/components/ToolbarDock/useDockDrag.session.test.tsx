import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ToolbarDock } from './ToolbarDock';
import type { ToolbarLayout } from './layout';
import { bar, bars, docks, handle, installDockGeometry, press, release, setup, start } from './testing/dockHarness';

installDockGeometry();

const ghost = bar('ghost', { render: () => null });

describe('a drag beside a bar drawn as nothing', () => {
  it('calls nothing for a drop back in the slot the bar was drawn in', () => {
    const onChange = setup(start([['file', 'ghost', 'view']]), [...bars, ghost]);
    press(handle('File'), [50, 15], [[60, 15], [65, 15]]);
    release([65, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('the release of a drag', () => {
  it('drops where the pointer is let go, past the last move', () => {
    const onChange = setup(start([['file', 'view'], ['shape']]));
    press(handle('File'), [50, 15], [[60, 15], [190, 15]]);
    release([150, 45]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view'], ['shape', 'file']]);
  });

  it('drops where it is let go when the release itself crosses the threshold', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], []);
    release([260, 15]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view', 'shape', 'file']]);
  });

  it('moves the bar in the layout the host has now, keeping a change it made mid-drag', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const dock = (layout: ToolbarLayout) => <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={onChange} />;
    const { rerender } = render(dock(start([['file', 'view', 'shape']])));
    press(handle('File'), [50, 15], [[60, 15], [160, 15]]);
    rerender(dock(start([['file', 'view']], [], [['shape']])));
    release([160, 15]);
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['view', 'file']], left: [], bottom: [['shape']] });
  });
});
