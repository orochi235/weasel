/** What Alt+arrows carry, and where a move that has to open a branch first lands. */
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { applyMove } from './Tree.fixtures';
import { Tree, type TreeNode, type TreeProps } from './Tree';

afterEach(cleanup);

const item = (name: string) => screen.getByRole('treeitem', { name });
const key = (k: string, name: string) => {
  act(() => item(name).focus());
  fireEvent.keyDown(item(name), { key: k, altKey: true });
};

describe('Alt+arrows on a row beneath a selected one', () => {
  const NODES: TreeNode[] = [{
    id: 'top', label: 'Top', children: [
      { id: 'a', label: 'A', children: [] },
      { id: 'p', label: 'P', children: [{ id: 'b', label: 'B' }, { id: 'c', label: 'C' }] },
      { id: 'z', label: 'Z' },
    ],
  }];
  const setup = (selectedIds: string[], start = NODES) => {
    const onMove = vi.fn();
    function Live() {
      const [nodes, setNodes] = useState<readonly TreeNode[]>(start);
      return (
        <Tree aria-label="T" nodes={nodes} expandedIds={['top', 'a', 'p']} selectionMode="multiple" selectedIds={selectedIds}
          onMove={(ids, target) => { onMove(ids, target); setNodes((n) => applyMove(n, ids, target)); }} />
      );
    }
    renderWithIcons(<Live />);
    return onMove;
  };

  it.each([
    ['ArrowUp', { parentId: 'top', index: 0 }],
    ['ArrowDown', { parentId: 'top', index: 3 }],
    ['ArrowLeft', { parentId: null, index: 1 }],
    ['ArrowRight', { parentId: 'a', index: 0 }],
  ])('%s moves the selected ancestor, and focus stays on the row', (k, target) => {
    const onMove = setup(['p', 'c']);
    key(k, 'C');
    expect(onMove.mock.calls).toEqual([[['p'], target]]);
    expect(document.activeElement).toBe(item('C'));
  });

  it('moves the selected ancestor of a row that is not selected itself', () => {
    const onMove = setup(['p']);
    key('ArrowLeft', 'C');
    expect(onMove.mock.calls).toEqual([[['p'], { parentId: null, index: 1 }]]);
    expect(document.activeElement).toBe(item('C'));
  });

  it('moves every selected row that shares the ancestor\'s parent', () => {
    const onMove = setup(['a', 'p', 'c']);
    key('ArrowDown', 'C');
    expect(onMove).toHaveBeenCalledWith(['a', 'p'], { parentId: 'top', index: 3 });
  });

  it('moves the ancestor alone when the rest of the selection sits elsewhere', () => {
    const onMove = setup(['p', 'c', 'q'], [...NODES, { id: 'q', label: 'Q' }]);
    key('ArrowUp', 'C');
    expect(onMove).toHaveBeenCalledWith(['p'], { parentId: 'top', index: 0 });
  });
});

describe('Alt+Right under a closed branch', () => {
  const NODES: TreeNode[] = [
    { id: 'g', label: 'G', children: [{ id: 'x', label: 'X' }] },
    { id: 'b', label: 'B' },
  ];
  const INTO_G = [['b'], { parentId: 'g', index: 1 }];
  /** `owner` decides what a tree whose expansion is controlled does when asked to open a branch. */
  const setup = (props: Partial<TreeProps> = {}, owner?: (ids: Set<string>, open: (ids: string[]) => void) => void) => {
    const onMove = vi.fn();
    const live: { open(ids: string[]): void; become(props: Partial<TreeProps>): void } = { open: () => {}, become: () => {} };
    function Live() {
      const [nodes, setNodes] = useState<readonly TreeNode[]>(NODES);
      const [open, setOpen] = useState<string[]>([]);
      const [over, setOver] = useState<Partial<TreeProps>>({});
      live.open = setOpen;
      live.become = setOver;
      return (
        <Tree aria-label="T" nodes={nodes} {...(owner ? { expandedIds: open, onExpandedChange: (ids) => owner(ids, setOpen) } : {})}
          onMove={(ids, target) => { onMove(ids, target); setNodes((n) => applyMove(n, ids, target)); }} {...props} {...over} />
      );
    }
    renderWithIcons(<Live />);
    return { onMove, live };
  };
  const lands = (onMove: ReturnType<typeof vi.fn>) => {
    expect(onMove.mock.calls).toEqual([INTO_G]);
    expect(item('B')).toHaveAttribute('aria-level', '2');
    expect(document.activeElement).toBe(item('B'));
  };
  const stays = (onMove: ReturnType<typeof vi.fn>) => {
    expect(onMove).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(item('B'));
  };
  const frame = () => act(async () => { await new Promise<void>((done) => { requestAnimationFrame(() => done()); }); });

  it('opens it and moves the row in, focus and all', () => {
    const { onMove } = setup();
    key('ArrowRight', 'B');
    lands(onMove);
  });

  it.each([
    ['in its handler', (ids: Set<string>, open: (ids: string[]) => void) => open([...ids])],
    ['by rendering before its handler returns', (ids: Set<string>, open: (ids: string[]) => void) => flushSync(() => open([...ids]))],
  ])('does the same where the owner of `expandedIds` accepts %s', (_, owner) => {
    const { onMove } = setup({}, owner);
    key('ArrowRight', 'B');
    lands(onMove);
  });

  it('moves nothing where the owner declines, even once the branch opens later', async () => {
    const { onMove, live } = setup({}, () => {});
    key('ArrowRight', 'B');
    stays(onMove);
    await frame();
    act(() => live.open(['g']));
    stays(onMove);
  });

  it.each([
    ['another key', () => fireEvent.keyDown(document.body, { key: 'a' })],
    ['a press', () => fireEvent.pointerDown(document.body)],
  ])('is called off by %s before the branch opens', (_, interrupt) => {
    const { onMove, live } = setup({}, () => {});
    key('ArrowRight', 'B');
    interrupt();
    act(() => live.open(['g']));
    stays(onMove);
  });

  it.each<[string, Partial<TreeProps>]>([
    ['`canDrop` refuses', { canDrop: () => false }],
    ['the row is immovable', { nodes: [NODES[0]!, { ...NODES[1]!, immovable: true }] }],
    ['another row sits above it', { nodes: [NODES[0]!, { id: 'n', label: 'N', children: [] }, NODES[1]!] }],
    ['the tree is read-only', { readOnly: true }],
  ])('moves nothing if %s by the time the branch opens', (_, over) => {
    const { onMove, live } = setup({}, () => {});
    key('ArrowRight', 'B');
    act(() => { live.become(over); live.open(['g']); });
    stays(onMove);
  });

  it('moves nothing while the branch it opened is folded away in another', () => {
    const onMove = vi.fn();
    const nodes: TreeNode[] = [{ id: 'top', label: 'Top', children: NODES }];
    const tree = (open: string[]) => <Tree aria-label="T" nodes={nodes} expandedIds={open} onExpandedChange={() => {}} onMove={onMove} />;
    const { rerender } = renderWithIcons(tree(['top']));
    key('ArrowRight', 'B');
    rerender(tree(['g']));
    expect(onMove).not.toHaveBeenCalled();
  });
});
