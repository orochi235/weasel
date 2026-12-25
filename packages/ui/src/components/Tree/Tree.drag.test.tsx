import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { KitSettingsProvider } from '@weasel-js/react';
import { renderWithIcons } from '../../testing/withIcons';
import { Tree, type TreeNode } from './Tree';
import { isApplePlatform } from '@weasel-js/gestures';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NODES: TreeNode[] = [
  { id: 'g', label: 'Group', children: [{ id: 'x', label: 'Ex' }, { id: 'y', label: 'Why' }] },
  { id: 'z', label: 'Zed' },
];
const ROW = 24;

/** Stamp each visible row's box, in document order, as real layout would: each level 16px in from its inline start.
 *  The tree's own box holds its rows. */
function stamp(tree: HTMLElement, rtl = false) {
  const items = Array.from(tree.querySelectorAll<HTMLElement>('[role="treeitem"]'));
  Object.defineProperty(tree, 'getBoundingClientRect', {
    configurable: true, writable: true,
    value: () => ({ top: 0, height: items.length * ROW, left: 0, width: 200, bottom: items.length * ROW, right: 200, x: 0, y: 0 } as DOMRect),
  });
  items.forEach((li, i) => {
    const level = Number(li.getAttribute('aria-level'));
    const row = li.firstElementChild as HTMLElement;
    const inset = (level - 1) * 16;
    const left = rtl ? 0 : inset;
    const right = rtl ? 200 - inset : 200;
    Object.defineProperty(row, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ top: i * ROW, height: ROW, left, width: right - left, bottom: (i + 1) * ROW, right, x: left, y: i * ROW } as DOMRect),
    });
  });
}

function setup(props: Partial<Parameters<typeof Tree>[0]> = {}) {
  const onMove = vi.fn();
  renderWithIcons(<Tree aria-label="T" nodes={NODES} defaultExpandedIds={['g']} selectionMode="single" onMove={onMove} {...props} />);
  const tree = screen.getByRole('tree');
  tree.setPointerCapture = vi.fn();
  tree.releasePointerCapture = vi.fn();
  stamp(tree);
  const row = (name: string) => screen.getByRole('treeitem', { name }).firstElementChild as HTMLElement;
  return { onMove, tree, row };
}

const press = (el: HTMLElement, y: number, x = 100) =>
  fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: x, clientY: y });
const mod = (held: boolean) => (isApplePlatform() ? { metaKey: held } : { ctrlKey: held });
const move = (y: number, x = 100, altKey = false, modKey = false) => fireEvent.pointerMove(document, { pointerId: 1, clientX: x, clientY: y, altKey, ...mod(modKey) });
const release = (y: number, x = 100, altKey = false, modKey = false) => fireEvent.pointerUp(document, { pointerId: 1, clientX: x, clientY: y, altKey, ...mod(modKey) });

describe('Tree — a selection whose mode is none', () => {
  it('moves the row alone, by drag and by key', () => {
    const { onMove, row } = setup({ selectionMode: 'none', selectedIds: ['x', 'z'] });
    press(row('Zed'), 80);
    move(3);
    release(3);
    expect(onMove).toHaveBeenLastCalledWith(['z'], { parentId: null, index: 0 });
    fireEvent.keyDown(screen.getByRole('treeitem', { name: 'Zed' }), { key: 'ArrowUp', altKey: true });
    expect(onMove).toHaveBeenLastCalledWith(['z'], { parentId: null, index: 0 });
    expect(onMove).toHaveBeenCalledTimes(2);
  });
});

describe('Tree — drag threshold', () => {
  it('picks a row up only past the gestures.dragPx kit setting', () => {
    const onMove = vi.fn();
    renderWithIcons(
      <KitSettingsProvider value={{ gestures: { dragPx: 40 } }}>
        <Tree aria-label="T" nodes={NODES} defaultExpandedIds={['g']} selectionMode="single" onMove={onMove} />
      </KitSettingsProvider>,
    );
    const tree = screen.getByRole('tree');
    tree.setPointerCapture = vi.fn();
    tree.releasePointerCapture = vi.fn();
    stamp(tree);
    press(screen.getByRole('treeitem', { name: 'Zed' }).firstElementChild as HTMLElement, 80);
    move(50);
    expect(screen.getAllByText('Zed')).toHaveLength(1);
    move(30);
    expect(screen.getAllByText('Zed')).toHaveLength(2);
    release(30);
  });
});

describe('Tree — drag ghost', () => {
  it('names a carried row that is hidden in a collapsed branch by its label', () => {
    const { row } = setup({ selectionMode: 'multiple', selectedIds: ['x', 'z'], defaultExpandedIds: [] });
    press(row('Zed'), 30);
    move(60);
    expect(screen.getByText('Ex')).toBeInTheDocument();
    release(60);
  });
});

describe('Tree — a ghost the caller draws', () => {
  const boxed = (tree: HTMLElement) => {
    tree.getBoundingClientRect = () => ({ top: 0, left: 0, right: 200, bottom: 96, width: 200, height: 96, x: 0, y: 0 }) as DOMRect;
  };

  it('draws what renderGhost returns in place of the rows, and says whether the pointer has left the tree', () => {
    const renderGhost = vi.fn((ids: readonly string[], where: { outside: boolean }) =>
      where.outside ? { content: <span>stand-in for {ids.join()}</span>, width: 300 } : null);
    const { row, tree } = setup({ renderGhost });
    boxed(tree);
    press(row('Zed'), 80);
    move(60);
    // Inside the tree the caller declined, so the rows are drawn.
    expect(renderGhost).toHaveBeenLastCalledWith(['z'], { outside: false, effect: 'move' });
    expect(screen.queryByText('stand-in for z')).toBeNull();
    expect(screen.getAllByText('Zed')).toHaveLength(2);

    move(60, 400);
    expect(renderGhost).toHaveBeenLastCalledWith(['z'], { outside: true, effect: 'move' });
    const ghost = screen.getByText('stand-in for z').parentElement!;
    expect(screen.getAllByText('Zed')).toHaveLength(1);
    // Its corner sits beside the pointer and a row's height under it, at the width asked for.
    expect([ghost.style.left, ghost.style.top, ghost.style.width]).toEqual(['410px', `${60 + ROW}px`, '300px']);
    release(60, 400);
    expect(screen.queryByText('stand-in for z')).toBeNull();
  });

  it('draws nothing of the caller\'s while `ghost` is off', () => {
    const renderGhost = () => ({ content: <span>stand-in</span>, width: 300 });
    const { row } = setup({ renderGhost, ghost: false });
    press(row('Zed'), 80);
    move(60, 400);
    expect(screen.queryByText('stand-in')).toBeNull();
    release(60, 400);
  });
});

describe('Tree — drag to copy', () => {
  it('copies on a drag released with Alt held, and moves nothing', () => {
    const onCopy = vi.fn();
    const { onMove, row } = setup({ onCopy });
    press(row('Zed'), 80);
    move(30, 100, true);
    expect(screen.getByRole('tree')).toHaveAttribute('data-drag-effect', 'copy');
    // The rows stay, so they are not drawn as lifted.
    expect(screen.getByRole('treeitem', { name: 'Zed' })).not.toHaveAttribute('data-dragging');
    release(30, 100, true);
    expect(onCopy).toHaveBeenCalledWith(['z'], { parentId: 'g', index: 0 });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('takes a copy where a move would be nothing: beside the row itself', () => {
    const onCopy = vi.fn();
    const { onMove, row } = setup({ onCopy });
    press(row('Zed'), 80);
    move(92, 100, true);     // lower half of Zed itself
    release(92, 100, true);
    expect(onCopy).toHaveBeenCalledWith(['z'], { parentId: null, index: 2 });
    release(92);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('goes by Alt at the release, and follows the key while the pointer is still', () => {
    const onCopy = vi.fn();
    const { onMove, row } = setup({ onCopy });
    press(row('Zed'), 80);
    move(30);
    fireEvent.keyDown(window, { key: 'Alt', altKey: true });
    expect(screen.getByRole('tree')).toHaveAttribute('data-drag-effect', 'copy');
    fireEvent.keyUp(window, { key: 'Alt' });
    expect(screen.getByRole('tree')).not.toHaveAttribute('data-drag-effect');
    release(30);
    expect(onMove).toHaveBeenCalledWith(['z'], { parentId: 'g', index: 0 });
    expect(onCopy).not.toHaveBeenCalled();
  });

  it('moves under Alt in a tree that takes no copies', () => {
    const { onMove, row } = setup();
    press(row('Zed'), 80);
    move(30, 100, true);
    expect(screen.getByRole('tree')).not.toHaveAttribute('data-drag-effect');
    release(30, 100, true);
    expect(onMove).toHaveBeenCalledWith(['z'], { parentId: 'g', index: 0 });
  });

  it('links on a drag released with Alt and Mod held, in a tree that takes links', () => {
    const onCopy = vi.fn();
    const onLink = vi.fn();
    const { onMove, row } = setup({ onCopy, onLink });
    press(row('Zed'), 80);
    move(30, 100, true, true);
    expect(screen.getByRole('tree')).toHaveAttribute('data-drag-effect', 'link');
    expect(screen.getByRole('treeitem', { name: 'Zed' })).not.toHaveAttribute('data-dragging');
    release(30, 100, true, true);
    expect(onLink).toHaveBeenCalledWith(['z'], { parentId: 'g', index: 0 });
    expect(onCopy).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('copies under Alt and Mod in a tree that takes copies and no links', () => {
    const onCopy = vi.fn();
    const { row } = setup({ onCopy });
    press(row('Zed'), 80);
    move(30, 100, true, true);
    release(30, 100, true, true);
    expect(onCopy).toHaveBeenCalledWith(['z'], { parentId: 'g', index: 0 });
  });

  it('tells canDrop the drag is a copy', () => {
    const canDrop = vi.fn(() => true);
    const { row } = setup({ onCopy: vi.fn(), canDrop });
    press(row('Zed'), 80);
    move(30, 100, true);
    expect(canDrop).toHaveBeenLastCalledWith(['z'], { parentId: 'g', index: 0 }, 'copy');
    release(30, 100, true);
  });
});

describe('Tree — drag to reorder', () => {
  it('is off without onMove: no drag starts', () => {
    const { row } = setup({ onMove: undefined });
    press(row('Zed'), 80);
    move(10);
    expect(screen.getByRole('treeitem', { name: 'Zed' })).not.toHaveAttribute('data-dragging');
    expect(screen.getAllByText('Zed')).toHaveLength(1);
    release(10);
  });

  it('moves a node before another across parents', () => {
    const { onMove, row } = setup();
    press(row('Zed'), 80);   // z is the 4th visible row: 72–96
    move(30);                // upper half of Ex (24–48)
    release(30);
    expect(onMove).toHaveBeenCalledWith(['z'], { parentId: 'g', index: 0 });
  });

  it('climbs out of a subtree by how far toward the inline start the pointer is, either way the tree reads', () => {
    for (const rtl of [false, true]) {
      const { onMove, tree, row } = setup();
      if (rtl) {
        tree.setAttribute('dir', 'rtl');
        stamp(tree, true);
      }
      const start = rtl ? 196 : 4;
      const deep = rtl ? 170 : 30;
      press(row('Ex'), 30, deep);
      move(66, start);           // lower half of Why (48–72), the last row of Group, at level 1's start
      release(66, start);
      expect(onMove).toHaveBeenLastCalledWith(['x'], { parentId: null, index: 1 });
      press(row('Ex'), 30, deep);
      move(66, deep);            // the same, a level in
      release(66, deep);
      expect(onMove).toHaveBeenLastCalledWith(['x'], { parentId: 'g', index: 2 });
      cleanup();
    }
  });

  it('marks the target row while dragging and clears it on drop', () => {
    const { row } = setup();
    press(row('Zed'), 80);
    move(30);
    expect(screen.getByRole('treeitem', { name: 'Ex' })).toHaveAttribute('data-drop', 'before');
    expect(screen.getByRole('treeitem', { name: 'Zed' })).toHaveAttribute('data-dragging', 'true');
    release(30);
    expect(screen.getByRole('treeitem', { name: 'Ex' })).not.toHaveAttribute('data-drop');
  });

  it('drops the drag on Escape: the rows stay, the marks clear, and a later release moves nothing', () => {
    const { onMove, row } = setup();
    press(row('Zed'), 80);
    move(30);
    expect(screen.getByRole('treeitem', { name: 'Zed' })).toHaveAttribute('data-dragging', 'true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('treeitem', { name: 'Zed' })).not.toHaveAttribute('data-dragging');
    expect(screen.getByRole('treeitem', { name: 'Ex' })).not.toHaveAttribute('data-drop');
    release(30);
    expect(onMove).not.toHaveBeenCalled();
    // The hook is free again, so the next press starts a drag of its own.
    press(row('Zed'), 80);
    move(30);
    expect(screen.getByRole('treeitem', { name: 'Zed' })).toHaveAttribute('data-dragging', 'true');
  });

  it('ends a drag when the tree turns read-only mid-drag: no copy, no link, no drop outside', () => {
    const calls = { onMove: vi.fn(), onCopy: vi.fn(), onLink: vi.fn(), onDropOutside: vi.fn() };
    const tree = (readOnly: boolean) => (
      <Tree aria-label="T" nodes={NODES} defaultExpandedIds={['g']} onDragOutside={() => true} readOnly={readOnly} {...calls} />
    );
    const { rerender } = renderWithIcons(tree(false));
    const el = screen.getByRole('tree');
    el.setPointerCapture = vi.fn();
    stamp(el);
    press(screen.getByRole('treeitem', { name: 'Zed' }).firstElementChild as HTMLElement, 80);
    move(30, 100, true);
    expect(el).toHaveAttribute('data-drag-effect', 'copy');
    rerender(tree(true));
    expect(el).not.toHaveAttribute('data-drag-effect');
    release(30, 100, true);
    for (const fn of Object.values(calls)) expect(fn).not.toHaveBeenCalled();
  });

  it('starts a drag from a press in a leaf\'s empty fold gutter, and none from a branch\'s mark', () => {
    const { row } = setup();
    const gutter = (name: string) => row(name).querySelector('[aria-hidden="true"]') as HTMLElement;
    fireEvent.pointerDown(gutter('Zed'), { pointerId: 1, button: 0, clientX: 4, clientY: 80 });
    move(30);
    expect(screen.getByRole('treeitem', { name: 'Zed' })).toHaveAttribute('data-dragging', 'true');
    release(30);
    fireEvent.pointerDown(gutter('Group'), { pointerId: 1, button: 0, clientX: 4, clientY: 10 });
    move(60);
    expect(screen.getByRole('treeitem', { name: 'Group' })).not.toHaveAttribute('data-dragging');
    release(60);
  });

  it('refuses a drop into the dragged node itself even when canDrop allows everything', () => {
    const canDrop = vi.fn(() => true);
    const { onMove, row } = setup({ canDrop });
    press(row('Group'), 10);
    move(40);                // onto Ex, a child of g
    expect(screen.getByRole('treeitem', { name: 'Group' })).toHaveAttribute('data-dragging', 'true');
    release(40);
    expect(canDrop).not.toHaveBeenCalled(); // the built-in refusal runs before canDrop
    expect(onMove).not.toHaveBeenCalled();
  });

  it('asks canDrop and draws no mark for a refused target', () => {
    const canDrop = vi.fn(() => false);
    const { onMove, row } = setup({ canDrop });
    press(row('Zed'), 80);
    move(30);
    expect(canDrop).toHaveBeenCalledWith(['z'], { parentId: 'g', index: 0 }, 'move');
    expect(screen.getByRole('treeitem', { name: 'Ex' })).not.toHaveAttribute('data-drop');
    release(30);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('still selects on a press that never drags', () => {
    const onSelectionChange = vi.fn();
    const { row } = setup({ onSelectionChange });
    press(row('Zed'), 80);
    release(80);
    fireEvent.click(row('Zed'));
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    expect([...onSelectionChange.mock.calls[0]![0]]).toEqual(['z']);
  });

  it('opens a collapsed branch held over for 600ms', () => {
    vi.useFakeTimers();
    const onExpandedChange = vi.fn();
    const { row } = setup({ defaultExpandedIds: [], onExpandedChange });
    // collapsed: rows are Group (0–24), Zed (24–48)
    press(row('Zed'), 40);
    move(12);
    act(() => { vi.advanceTimersByTime(600); });
    expect([...onExpandedChange.mock.calls.at(-1)![0]]).toEqual(['g']);
  });

  it('tells an outside target it has left with the effect the drag was in', () => {
    const onDragOutside = vi.fn(() => true);
    const { tree, row } = setup({ onCopy: vi.fn(), onDragOutside });
    Object.defineProperty(tree, 'getBoundingClientRect', {
      configurable: true, value: () => ({ top: 0, left: 0, right: 200, bottom: 72, width: 200, height: 72 } as DOMRect),
    });
    press(row('Zed'), 60);
    move(60, 400, true);
    move(60, 100, true);
    release(60, 100, true);
    expect(onDragOutside).toHaveBeenLastCalledWith(['z'], null, 'copy');
  });

  it('tells an outside target that refused the drag once the drag comes back', () => {
    const onDragOutside = vi.fn(() => false);
    const { tree, row } = setup({ onDragOutside });
    Object.defineProperty(tree, 'getBoundingClientRect', {
      configurable: true, value: () => ({ top: 0, left: 0, right: 200, bottom: 72, width: 200, height: 72 } as DOMRect),
    });
    press(row('Zed'), 60);
    move(60, 400);
    move(60, 50);
    expect(onDragOutside).toHaveBeenLastCalledWith(['z'], null, 'move');
    release(60, 50);
  });

  it('leaves a disabled branch closed however long a drag rests over it', () => {
    vi.useFakeTimers();
    const onExpandedChange = vi.fn();
    const nodes: TreeNode[] = [{ ...NODES[0]!, disabled: true }, NODES[1]!];
    const { row } = setup({ nodes, defaultExpandedIds: [], onExpandedChange });
    press(row('Zed'), 40);
    move(12);
    act(() => { vi.advanceTimersByTime(600); });
    expect(onExpandedChange).not.toHaveBeenCalled();
  });

  it('does not start a drag from a disabled node', () => {
    const nodes: TreeNode[] = [{ id: 'a', label: 'Aye', disabled: true }, { id: 'b', label: 'Bee' }];
    const canDrop = vi.fn(() => true);
    const { onMove, row } = setup({ nodes, canDrop });
    press(row('Aye'), 10);
    move(40);
    expect(screen.getByRole('treeitem', { name: 'Aye' })).not.toHaveAttribute('data-dragging');
    release(40);
    expect(canDrop).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('calls a stable callback ref once across a rerender', () => {
    const cb = vi.fn();
    const { rerender } = renderWithIcons(<Tree aria-label="T" nodes={NODES} onMove={vi.fn()} ref={cb} />);
    rerender(<Tree aria-label="T" nodes={NODES} onMove={vi.fn()} ref={cb} />);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0]![0]).toBe(screen.getByRole('tree'));
  });

  it('points a ref at the tree once nodes arrive after an empty mount', () => {
    const ref = createRef<HTMLUListElement>();
    const { rerender } = renderWithIcons(<Tree aria-label="T" nodes={[]} ref={ref} />);
    expect(ref.current).toBeNull();
    rerender(<Tree aria-label="T" nodes={NODES} ref={ref} />);
    expect(ref.current).toBe(screen.getByRole('tree'));
    rerender(<Tree aria-label="T" nodes={[]} ref={ref} />);
    expect(ref.current).toBeNull();
  });

  it('drops nothing released off the tree\'s box, as a drop from outside lands nowhere there', () => {
    const { onMove, tree, row } = setup();
    press(row('Zed'), 80);
    move(30);
    move(30, 500);
    expect(tree.querySelector('[data-drop]')).toBeNull();
    release(30, 500);
    expect(onMove).not.toHaveBeenCalled();
    press(row('Zed'), 80);
    move(300);
    release(300);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('draws no drop mark where a drop would leave the row in place', () => {
    const { tree, row } = setup();
    press(row('Ex'), 30);
    move(60);
    move(30);
    expect(screen.getByRole('treeitem', { name: 'Ex' })).toHaveAttribute('data-dragging', 'true');
    expect(tree.querySelector('[data-drop]')).toBeNull();
  });
});

describe('Tree — keyboard moves', () => {
  const focusOn = (name: string) => act(() => screen.getByRole('treeitem', { name }).focus());
  const key = (k: string) => fireEvent.keyDown(document.activeElement!, { key: k, altKey: true });
  /** Past the frame a move has to land in before the tree stops waiting to refocus its node. */
  const frame = () => act(async () => { await new Promise<void>((done) => { requestAnimationFrame(() => done()); }); });

  it('moves among siblings with Alt+Up/Down', () => {
    const { onMove } = setup();
    focusOn('Why');
    key('ArrowUp');
    expect(onMove).toHaveBeenLastCalledWith(['y'], { parentId: 'g', index: 0 });
  });

  it('outdents with Alt+Left and indents with Alt+Right', async () => {
    const { onMove } = setup();
    focusOn('Ex');
    key('ArrowLeft');
    expect(onMove).toHaveBeenLastCalledWith(['x'], { parentId: null, index: 1 });
    await frame();
    focusOn('Zed');
    key('ArrowRight');
    expect(onMove).toHaveBeenLastCalledWith(['z'], { parentId: 'g', index: 2 });
  });

  it('indents with Alt+Right under no closed disabled branch, which could not open to show it', () => {
    const onExpandedChange = vi.fn();
    const nodes: TreeNode[] = [{ ...NODES[0]!, disabled: true }, NODES[1]!];
    const { onMove } = setup({ nodes, defaultExpandedIds: [], onExpandedChange });
    focusOn('Zed');
    key('ArrowRight');
    expect(onMove).not.toHaveBeenCalled();
    expect(onExpandedChange).not.toHaveBeenCalled();
  });

  it('outdents with Alt+Right and indents with Alt+Left in a right-to-left tree', async () => {
    const { onMove, tree } = setup();
    tree.setAttribute('dir', 'rtl');
    focusOn('Ex');
    key('ArrowRight');
    expect(onMove).toHaveBeenLastCalledWith(['x'], { parentId: null, index: 1 });
    await frame();
    focusOn('Zed');
    key('ArrowLeft');
    expect(onMove).toHaveBeenLastCalledWith(['z'], { parentId: 'g', index: 2 });
  });

  it('routes keyboard moves through canDrop', () => {
    const { onMove } = setup({ canDrop: () => false });
    focusOn('Why');
    key('ArrowUp');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('treats Alt+arrows as plain navigation without onMove', () => {
    setup({ onMove: undefined });
    focusOn('Ex');
    key('ArrowLeft');
    expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Group' }));
  });

  it('leaves focus alone on a later render when the move never changed the nodes', async () => {
    const { rerender } = renderWithIcons(<Tree aria-label="T" nodes={NODES} defaultExpandedIds={['g']} onMove={() => {}} />);
    focusOn('Why');
    key('ArrowUp');
    await frame();
    focusOn('Zed');
    rerender(<Tree aria-label="T again" nodes={NODES} defaultExpandedIds={['g']} onMove={() => {}} />);
    expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Zed' }));
  });

  it('keeps focus on the moved node after it remounts under its new parent', () => {
    function Live() {
      const [nodes, setNodes] = useState<TreeNode[]>(NODES);
      return (
        <Tree aria-label="T" nodes={nodes} defaultExpandedIds={['g']} onMove={(ids, t) => {
          // test-only: move z into g at t.index
          if (ids[0] === 'z' && t.parentId === 'g') setNodes([{ ...NODES[0]!, children: [...NODES[0]!.children!, NODES[1]!] }]);
        }} />
      );
    }
    renderWithIcons(<Live />);
    focusOn('Zed');
    key('ArrowRight');
    expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Zed' }));
  });
});

describe('Tree — a Mac secondary click', () => {
  it('leaves a Ctrl-press on a Mac to the context menu: no capture, no drag', () => {
    vi.stubGlobal('navigator', { platform: 'MacIntel', userAgent: '' });
    try {
      const { onMove, tree, row } = setup();
      fireEvent.pointerDown(row('Zed'), { pointerId: 1, button: 0, ctrlKey: true, clientX: 100, clientY: 80 });
      move(20);
      expect(tree.setPointerCapture).not.toHaveBeenCalled();
      expect(screen.getAllByText('Zed')).toHaveLength(1);
      release(20);
      expect(onMove).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Tree — touch on a row it drags', () => {
  const css = readFileSync(resolve(__dirname, 'Tree.module.css'), 'utf8');
  const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.[\]]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';

  it('keeps a touch from scrolling only on the rows of a tree that drags them, plain, linked, and in a grid', () => {
    expect(rule('.row')).not.toMatch(/touch-action/);
    expect(rule('.row[data-drags]')).toMatch(/touch-action:\s*none/);
    const linked: TreeNode[] = [...NODES, { id: 'l', label: 'Link', href: '#l' }];
    for (const grid of [false, true]) {
      // A node with controls makes the tree a treegrid.
      const nodes = grid ? [...linked, { id: 'c', label: 'Controlled', controls: <button type="button">Hide</button> }] : linked;
      const { unmount } = renderWithIcons(<Tree aria-label="T" nodes={nodes} defaultExpandedIds={['g']} onMove={vi.fn()} />);
      for (const name of ['Ex', 'Zed', 'Link']) {
        // A grid's row element is the row itself; a tree's is the first child of its treeitem.
        const row = grid ? screen.getByRole('row', { name }) : screen.getByRole('treeitem', { name }).firstElementChild;
        expect(row, `${name}${grid ? ' in a grid' : ''}`).toHaveAttribute('data-drags');
      }
      unmount();
    }
    renderWithIcons(<Tree aria-label="T" nodes={NODES} defaultExpandedIds={['g']} />);
    expect(screen.getByRole('tree').querySelector('[data-drags]')).toBeNull();
  });
});
