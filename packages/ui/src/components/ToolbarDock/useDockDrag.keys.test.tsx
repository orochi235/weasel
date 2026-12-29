import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { ToolbarDock } from './ToolbarDock';
import { useDockHandle } from './dockContext';
import { placeWords } from './dockDrop';
import type { DockSpec } from './layout';
import { bar, bars, docks, handle, installDockGeometry, setup, start } from './testing/dockHarness';

installDockGeometry();

const key = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k, altKey: true }));
const ghost = bar('ghost', { render: () => null });

describe('Alt+arrows past a row of bars drawn as nothing', () => {
  it('steps over the row to the next one that draws a bar', () => {
    const onChange = setup(start([['file'], ['ghost'], ['view']]), [bars[0]!, bars[1]!, ghost]);
    key(handle('File'), 'ArrowDown');
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['ghost'], ['file', 'view']]);
  });
});

describe('Alt+arrows in a row whose direction differs from the handle’s', () => {
  it('follows the row as drawn, not the handle', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    document.querySelector<HTMLElement>('[data-dock-row]')!.style.direction = 'rtl';
    handle('File').style.direction = 'ltr';
    key(handle('File'), 'ArrowRight');
    expect(onChange).not.toHaveBeenCalled();
    key(handle('File'), 'ArrowLeft');
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view', 'file', 'shape']]);
  });
});

describe('what a keyboard move announces', () => {
  it.each(['synchronous', 'late', 'unanswered'])('follows a %s host response', (response) => {
    const original = start([['file', 'view', 'shape']]);
    const reset = { ...original };
    const draw = () => <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={change} />;
    let layout = original;
    const change = vi.fn(() => {
      if (response === 'synchronous') {
        layout = reset;
        rerender(draw());
      }
    });
    const { rerender } = render(draw());
    key(handle('File'), 'ArrowRight');
    const status = document.querySelector('[data-dock-announce]');
    expect(status).toHaveTextContent(`position ${response === 'synchronous' ? 1 : 2} of 3`);
    if (response === 'late') {
      layout = reset;
      rerender(draw());
      expect(status).toHaveTextContent('position 1 of 3');
    }
  });

  it('replaces the live text when the same move is repeated after a host reset', () => {
    const original = start([['file', 'view', 'shape']]);
    const change = vi.fn();
    const draw = (layout: typeof original) => <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={change} />;
    const { rerender } = render(draw(original));
    key(handle('File'), 'ArrowRight');
    const status = document.querySelector('[data-dock-announce]')!;
    const first = status.firstChild;
    rerender(draw({ ...original }));
    key(handle('File'), 'ArrowRight');
    expect(status).toHaveTextContent('position 2 of 3');
    expect(status.firstChild).not.toBe(first);
  });

  it('names the dock the bar moved into', () => {
    setup(start([['file']], [], [['view']]));
    key(handle('File'), 'ArrowDown');
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('File toolbar, left dock, column 1, position 1 of 1');
    key(handle('File'), 'ArrowRight');
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('File toolbar, bottom dock, row 1, position 2 of 2');
  });

  it('tells apart docks on one edge, by their labels or else by their order', () => {
    const three: DockSpec[] = [{ id: 'a', edge: 'top' }, { id: 'b', edge: 'top' }, { id: 'c', edge: 'bottom', label: 'Status' }];
    const one = { ...bars[0]!, docks: ['a', 'b', 'c'] };
    const at = (dock: string) => placeWords({ docks: { [dock]: [['file']] }, floating: {} }, three, one);
    expect([at('a'), at('b'), at('c')]).toEqual([
      'File toolbar, top dock 1, row 1, position 1 of 1',
      'File toolbar, top dock 2, row 1, position 1 of 1',
      'File toolbar, Status, row 1, position 1 of 1',
    ]);
  });
});

function Custom() {
  const h = useDockHandle();
  return <span {...h?.props}>Grip</span>;
}

describe('a custom bar built on useDockHandle', () => {
  it('keeps focus on its handle once a keyboard move draws it in another dock', () => {
    setup(start([['custom', 'file']]), [bar('custom', { render: () => <Custom /> }), bars[0]!]);
    handle('Custom').focus();
    key(handle('Custom'), 'ArrowDown');
    expect(document.querySelector('[data-dock="left"]')).toContainElement(handle('Custom'));
    expect(handle('Custom')).toHaveFocus();
  });
});

it('offers move grips only when the host accepts layout changes', () => {
  const { container } = render(<ToolbarDock docks={docks} bars={bars} movable />);
  expect(container.querySelector('[data-dock-handle], [data-dock-announce]')).toBeNull();
});

it('leaves keyboard moves to the host for a floating-only bar', () => {
  const onLayoutChange = vi.fn();
  render(<ToolbarDock docks={[]} bars={[{ ...bars[0]!, float: true }]} movable onLayoutChange={onLayoutChange} />);
  const grip = handle('File');
  expect(grip).not.toHaveAttribute('aria-keyshortcuts');
  expect(fireEvent.keyDown(grip, { key: 'Enter', altKey: true })).toBe(true);
  expect(fireEvent.keyDown(grip, { key: 'ArrowLeft', altKey: true })).toBe(true);
});

it('skips an empty portal host in an iframe', () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  const moves: ReturnType<typeof start>[] = [];
  const offered = [bars[0]!, { ...ghost, render: () => <Nothing /> }, bars[1]!];
  const layout = start([['file', 'ghost', 'view']]);
  const { unmount } = render(createPortal(
    <ToolbarDock docks={docks} bars={offered} layout={layout} movable onLayoutChange={(next) => moves.push(next)} />,
    frame.contentDocument!.body,
  ));
  try {
    const grip = frame.contentDocument!.querySelector('[aria-label="Move File toolbar"]')!;
    key(grip, 'ArrowRight');
    expect(moves[0]?.docks.top).toEqual([['ghost', 'view', 'file']]);
  } finally {
    unmount();
    frame.remove();
  }
});

function Nothing() {
  return null;
}
