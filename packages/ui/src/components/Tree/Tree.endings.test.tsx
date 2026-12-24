/** Every way a press on a tree's row ends, and what each tells the tree's owner. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { isApplePlatform } from '@weasel-js/gestures';
import { renderWithIcons } from '../../testing/withIcons';
import { Tree, type TreeNode } from './Tree';

afterEach(cleanup);

const ROW = 24;
const NODES: TreeNode[] = ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id.toUpperCase() }));

const box = (top: number, height: number) => ({ top, height, left: 0, width: 200, bottom: top + height, right: 200, x: 0, y: top }) as DOMRect;

function setup(props: Partial<Parameters<typeof Tree>[0]> = {}) {
  const heard: unknown[][] = [];
  const tree = (over: Partial<Parameters<typeof Tree>[0]> = {}) => (
    <Tree
      aria-label="T" nodes={NODES} selectionMode="single" selectedIds={[]}
      onMove={(ids, to) => { heard.push(['move', ids, to]); }}
      onSelectionChange={(ids) => { heard.push(['select', [...ids]]); }}
      onAction={(id) => { heard.push(['action', id]); }}
      {...props} {...over}
    />
  );
  const view = renderWithIcons(tree());
  const el = screen.getByRole('tree');
  const stamp = () => {
    el.getBoundingClientRect = () => box(0, NODES.length * ROW);
    el.querySelectorAll<HTMLElement>('[role="treeitem"]').forEach((li, i) => {
      (li.firstElementChild as HTMLElement).getBoundingClientRect = () => box(i * ROW, ROW);
    });
  };
  stamp();
  const row = (name: string) => screen.getByRole('treeitem', { name }).firstElementChild as HTMLElement;
  return { heard, el, row, stamp, unmount: view.unmount, rerender: (over: Partial<Parameters<typeof Tree>[0]>) => { view.rerender(tree(over)); stamp(); } };
}

const at = (clientY: number, buttons = 1) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX: 100, clientY });
const move = (y: number) => fireEvent.pointerMove(document, at(y));
const release = (y: number) => fireEvent.pointerUp(document, at(y, 0));
const marks = () => document.querySelectorAll('[data-dragging], [data-drop]').length;

const MOVED = [['move', ['a'], { parentId: null, index: 4 }]];

describe('a press on a tree row', () => {
  it('let go after a drag moves the row once, and its click picks nothing', () => {
    const { heard, row } = setup();
    fireEvent.pointerDown(row('A'), at(10));
    move(40);
    move(94);
    release(94);
    expect(heard).toEqual(MOVED);
    expect(marks()).toBe(0);
  });

  it('let go in place picks the row once, though its click follows, by the keys held at the press', () => {
    const { heard, row } = setup({ selectionMode: 'multiple', selectedIds: ['a'] });
    fireEvent.pointerDown(row('C'), { ...at(60), ...(isApplePlatform() ? { metaKey: true } : { ctrlKey: true }) });
    move(62);
    release(62);
    fireEvent.click(row('C'));
    expect(heard[0]).toEqual(['select', ['a', 'c']]);
    expect(heard.filter(([what]) => what === 'select')).toHaveLength(1);
  });

  it.each<[string, () => void]>([
    ['Escape', () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
    ['a new press of the same pointer', () => { fireEvent.pointerDown(document.body, at(200)); }],
  ])('dragged and then interrupted by %s moves and picks nothing, then or later', (_, interrupt) => {
    const { heard, row } = setup();
    fireEvent.pointerDown(row('A'), at(10));
    move(94);
    expect(marks()).toBeGreaterThan(0);
    interrupt();
    expect(marks()).toBe(0);
    move(80);
    release(80);
    expect(heard).toEqual([]);
  });

  it.each<[string, () => void]>([
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
  ])('interrupted before it moves by %s picks nothing', (_, interrupt) => {
    const { heard, row } = setup();
    fireEvent.pointerDown(row('A'), at(10));
    interrupt();
    release(10);
    expect(heard).toEqual([]);
  });

  it('neither moves nor picks for a release the page never saw short of the threshold, wherever the pointer comes back', () => {
    const { heard, row } = setup();
    fireEvent.pointerDown(row('A'), at(10));
    fireEvent.pointerMove(document, at(94, 0));
    expect(heard).toEqual([]);
    expect(marks()).toBe(0);
  });

  it('drops where the pointer comes back for a release the page never saw during a drag', () => {
    const { heard, row } = setup();
    fireEvent.pointerDown(row('A'), at(10));
    move(40);
    fireEvent.pointerMove(document, at(94, 0));
    expect(heard).toEqual(MOVED);
  });

  it('ends with the tree, telling the place outside it the drag has gone', () => {
    const onDragOutside = vi.fn(() => true);
    const { heard, row, unmount } = setup({ onDragOutside });
    fireEvent.pointerDown(row('A'), at(10));
    move(300);
    unmount();
    expect(onDragOutside).toHaveBeenLastCalledWith(['a'], null, 'move');
    release(94);
    expect(heard).toEqual([]);
  });

  it('ends when its drop throws, and leaves the tree ready for the next', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onDragOutside = vi.fn(() => true);
    const onDropOutside = vi.fn(() => { throw new Error('gone'); });
    const { heard, row } = setup({ onDragOutside, onDropOutside });
    fireEvent.pointerDown(row('A'), at(10));
    move(300);
    release(300);
    expect(onDropOutside).toHaveBeenCalledTimes(1);
    expect(onDragOutside).toHaveBeenLastCalledWith(['a'], null, 'move');
    expect(marks()).toBe(0);
    fireEvent.pointerDown(row('A'), at(10));
    move(94);
    release(94);
    expect(heard).toEqual(MOVED);
    logged.mockRestore();
  });

  it('belongs to the finger that began it', () => {
    const { heard, row } = setup();
    fireEvent.pointerDown(row('A'), at(10));
    move(40);
    fireEvent.pointerDown(row('C'), { ...at(60), pointerId: 2 });
    fireEvent.pointerMove(document, { ...at(10), pointerId: 2 });
    fireEvent.pointerUp(document, { ...at(10, 0), pointerId: 2 });
    expect(heard).toEqual([]);
    release(94);
    expect(heard).toEqual(MOVED);
  });

  it('outlives the element it began on', () => {
    const { heard, row, rerender } = setup();
    const began = row('A');
    fireEvent.pointerDown(began, at(10));
    move(40);
    rerender({ nodes: NODES.slice(1) });
    rerender({ nodes: NODES });
    expect(began.isConnected).toBe(false);
    move(94);
    release(94);
    expect(heard).toEqual(MOVED);
  });

  it('that a hold refuses once it drags ends there, and one it finds in place still picks', () => {
    const { heard, row, rerender } = setup();
    fireEvent.pointerDown(row('A'), at(10));
    rerender({ readOnly: true });
    move(94);
    expect(marks()).toBe(0);
    release(94);
    expect(heard).toEqual([]);
    rerender({ readOnly: false });
    fireEvent.pointerDown(row('A'), at(10));
    rerender({ readOnly: true });
    release(10);
    expect(heard[0]).toEqual(['select', ['a']]);
  });

  // PROXY: jsdom's capture has no consequence. In a browser, capture at the press would take a linked row's click.
  it('captures the pointer at the press, and for a linked row only once it drags', () => {
    const { el, row } = setup({ nodes: [...NODES, { id: 'l', label: 'L', href: '#l' }] });
    const capture = el.setPointerCapture = vi.fn();
    const letGo = el.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(row('A'), at(10));
    expect(capture).toHaveBeenCalledWith(1);
    release(10);
    expect(letGo).toHaveBeenCalledWith(1);
    capture.mockClear();
    fireEvent.pointerDown(row('L'), at(100));
    expect(capture).not.toHaveBeenCalled();
    move(60);
    expect(capture).toHaveBeenCalledWith(1);
    release(60);
  });
});
