import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ToolbarDock } from './ToolbarDock';
import type { ToolbarLayout } from './layout';
import { bar, bars, docks, handle, installDockGeometry, press, release, start } from './testing/dockHarness';

installDockGeometry();

it('returns keyboard focus to the moved handle when its toolbar contains a nested dock', () => {
  const file = bar('file');
  const inner = [bar('inner')];
  const outer = [{ ...file, render: (orientation: Parameters<typeof file.render>[0]) => (
    <>
      <ToolbarDock docks={docks} bars={inner} movable onLayoutChange={() => {}} />
      {file.render(orientation)}
    </>
  ) }, bars[1]!];
  render(<ToolbarDock docks={docks} bars={outer} layout={start([['file'], ['view']])} movable onLayoutChange={() => {}} />);
  handle('File').focus();
  fireEvent.keyDown(handle('File'), { key: 'ArrowDown', altKey: true });
  expect(handle('File')).toHaveFocus();
});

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

  it('with bars of the same ids, marks and moves only the bars of the dock dragged in', () => {
    const [outer, inner] = [vi.fn<(l: ToolbarLayout) => void>(), vi.fn<(l: ToolbarLayout) => void>()];
    const { container } = render(
      <ToolbarDock docks={docks} bars={bars} layout={start([['file', 'view', 'shape']])} movable onLayoutChange={outer}>
        <ToolbarDock docks={docks} bars={bars} layout={start([['file', 'view', 'shape']])} movable onLayoutChange={inner} />
      </ToolbarDock>,
    );
    const nested = container.querySelector('[data-toolbar-dock] [data-toolbar-dock]')!;
    const [innerFile, outerFile] = [true, false].map((within) =>
      screen.getAllByRole('button', { name: 'Move File toolbar' }).find((b) => nested.contains(b) === within)!);
    for (const [file, inside, told, other] of [[outerFile, false, outer, inner], [innerFile, true, inner, outer]] as const) {
      other.mockClear();
      press(file, [50, 15], [[60, 15], [170, 15]]);
      const marked = [...document.querySelectorAll('[data-dock-dragging], [data-dock-drop]')];
      expect(marked).toHaveLength(2);
      expect(marked.every((el) => nested.contains(el) === inside)).toBe(true);
      release([170, 15]);
      expect(told.mock.calls.map(([l]) => l.docks.top)).toEqual([[['view', 'file', 'shape']]]);
      expect(other).not.toHaveBeenCalled();
    }
  });

  it('with bars of the same ids, leaves Alt+arrow in the inner dock to it', () => {
    const [outer, inner] = [vi.fn<(l: ToolbarLayout) => void>(), vi.fn<(l: ToolbarLayout) => void>()];
    const { container } = render(
      <ToolbarDock docks={docks} bars={bars} layout={start([['file', 'view', 'shape']])} movable onLayoutChange={outer}>
        <ToolbarDock docks={docks} bars={bars} layout={start([['file', 'view', 'shape']])} movable onLayoutChange={inner} />
      </ToolbarDock>,
    );
    const nested = container.querySelector<HTMLElement>('[data-toolbar-dock] [data-toolbar-dock]')!;
    fireEvent.keyDown(within(nested).getByRole('button', { name: 'Move File toolbar' }), { key: 'ArrowRight', altKey: true });
    expect(inner.mock.calls.map(([l]) => l.docks.top)).toEqual([[['view', 'file', 'shape']]]);
    expect(outer).not.toHaveBeenCalled();
  });
});
