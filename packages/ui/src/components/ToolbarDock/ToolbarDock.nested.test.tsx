import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ToolbarDock } from './ToolbarDock';
import type { ToolbarLayout } from './layout';
import { bar, bars, docks, handle, installDockGeometry, press, release, start } from './testing/dockHarness';

installDockGeometry();

describe('a ToolbarDock nested in another’s workspace', () => {
  it('leaves the outer dock’s drag to the outer dock’s own rows', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const inner = ['a', 'b', 'c'].map((id) => bar(id));
    render(
      <ToolbarDock docks={docks} bars={bars} layout={start([['file', 'view']])} movable onLayoutChange={onChange}>
        <ToolbarDock docks={docks} bars={inner} layout={start([['a'], ['b', 'c']])} />
      </ToolbarDock>,
    );
    press(handle('File'), [50, 15], [[60, 15], [150, 50]]);
    release([150, 50]);
    expect(onChange).not.toHaveBeenCalled();
  });
});
