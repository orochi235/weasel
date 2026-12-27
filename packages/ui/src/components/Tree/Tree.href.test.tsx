import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Tree, type TreeNode } from './Tree';

afterEach(cleanup);

const NODES: readonly TreeNode[] = [
  { id: 'docs', label: 'Docs', href: '#/docs', children: [{ id: 'intro', label: 'Intro', href: '#/intro' }] },
  { id: 'plain', label: 'Plain' },
];

const item = (name: string) => screen.getByRole('treeitem', { name });
const link = (name: string) => within(item(name)).getAllByRole('link')[0]!;

/** Clicks `el` and reports whether the tree left the event's default — the browser's navigation — alone. */
function clickLeaves(el: Element, init: MouseEventInit = {}): boolean {
  let left = false;
  const record = (event: Event) => {
    left = !event.defaultPrevented;
    // jsdom would navigate this page on an unprevented click on a link; the test only needs to know it was left.
    event.preventDefault();
  };
  document.addEventListener('click', record);
  fireEvent.click(el, init);
  document.removeEventListener('click', record);
  return left;
}

describe('Tree rows with an href', () => {
  it('renders the row as a link out of the tab order, under a treeitem that keeps its name', () => {
    render(<Tree aria-label="Pages" nodes={NODES} />);
    const docs = link('Docs');
    expect(docs).toHaveAttribute('href', '#/docs');
    expect(docs).toHaveAttribute('tabindex', '-1');
    expect(item('Docs')).toHaveAttribute('tabindex', '0');
    expect(within(item('Plain')).queryByRole('link')).toBeNull();
  });

  it('activates and focuses the row on a plain click, keeping the browser from following the link', () => {
    const onAction = vi.fn();
    render(<Tree aria-label="Pages" nodes={NODES} defaultExpandedIds={['docs']} onAction={onAction} selectionMode="single" />);
    expect(clickLeaves(link('Intro'))).toBe(false);
    expect(onAction).toHaveBeenCalledWith('intro', expect.objectContaining({ shiftKey: false }));
    expect(item('Intro')).toHaveAttribute('aria-selected', 'true');
    expect(item('Intro')).toHaveFocus();
  });

  it.each(['twisty', 'leading'] as const)('leaves a middle click to the browser, except on the mark that folds by %s', (foldBy) => {
    const onExpandedChange = vi.fn();
    render(<Tree aria-label="Pages" nodes={NODES} foldBy={foldBy} onExpandedChange={onExpandedChange} />);
    const middle = (el: Element) => fireEvent(el, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
    expect(middle(screen.getByText('Docs'))).toBe(true);
    expect(middle(link('Docs').querySelector('[data-tree-twisty]')!)).toBe(false);
    expect(onExpandedChange).not.toHaveBeenCalled();
  });

  it('activates on a Shift-click too', () => {
    const onAction = vi.fn();
    render(<Tree aria-label="Pages" nodes={NODES} defaultExpandedIds={['docs']} onAction={onAction} />);
    expect(clickLeaves(link('Intro'), { shiftKey: true })).toBe(false);
    expect(onAction).toHaveBeenCalledWith('intro', expect.objectContaining({ shiftKey: true }));
  });

  it.each([{ metaKey: true }, { ctrlKey: true }, { altKey: true }])('leaves a click with %o to the browser', (mods) => {
    const onAction = vi.fn();
    render(<Tree aria-label="Pages" nodes={NODES} defaultExpandedIds={['docs']} onAction={onAction} selectionMode="single" />);
    expect(clickLeaves(link('Intro'), mods)).toBe(true);
    expect(onAction).not.toHaveBeenCalled();
    expect(item('Intro')).toHaveAttribute('aria-selected', 'false');
  });

  it('folds a linked branch from its twisty without following the link or activating it', () => {
    const onAction = vi.fn();
    render(<Tree aria-label="Pages" nodes={NODES} onAction={onAction} />);
    const twisty = item('Docs').querySelector('[data-tree-twisty]')!;
    expect(clickLeaves(twisty)).toBe(false);
    expect(item('Docs')).toHaveAttribute('aria-expanded', 'true');
    expect(onAction).not.toHaveBeenCalled();
  });

  it.each([
    ['a disabled row', { disabled: true }, {}],
    ['a disabled tree', {}, { disabled: true }],
  ] as const)('gives the browser nothing to follow on %s, and keeps its element', (_, node, tree) => {
    const onAction = vi.fn();
    const page = (held: boolean) => (
      <Tree aria-label="Pages" nodes={[{ id: 'a', label: 'A', href: '#/a', ...(held ? node : {}) }]} onAction={onAction} {...(held ? tree : {})} />
    );
    const { rerender } = render(page(false));
    const anchor = link('A');
    rerender(page(true));
    expect(item('A').firstElementChild).toBe(anchor);
    expect(anchor).not.toHaveAttribute('href');
    fireEvent.click(anchor);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('keeps its links under read-only, which still activates', () => {
    render(<Tree aria-label="Pages" nodes={NODES} readOnly />);
    expect(link('Docs')).toHaveAttribute('href', '#/docs');
  });

  it('activates a linked row from the keyboard as any other row', () => {
    const onAction = vi.fn();
    render(<Tree aria-label="Pages" nodes={NODES} onAction={onAction} />);
    fireEvent.keyDown(item('Plain'), { key: 'Home' });
    fireEvent.keyDown(item('Docs'), { key: 'Enter' });
    expect(onAction).toHaveBeenCalledWith('docs', expect.anything());
  });
});

describe('Tree rows with an href, in a tree that drags', () => {
  /** Presses and releases `el` without moving, as a click does, then clicks it with `init`. jsdom never retargets a
   *  click to the element holding the pointer, so the press capturing nothing stands in for the click reaching `el`. */
  function pressClick(el: Element, init: MouseEventInit = {}): boolean {
    const tree = screen.getByRole('tree');
    tree.setPointerCapture = vi.fn();
    tree.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 10, clientY: 10, ...init });
    fireEvent.pointerUp(document, { pointerId: 1, button: 0, clientX: 10, clientY: 10, ...init });
    expect(tree.setPointerCapture).not.toHaveBeenCalled();
    // Read after the dispatch: the drag stops the click in capture, before any listener of the test's could see it.
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
    el.dispatchEvent(click);
    return !click.defaultPrevented;
  }

  it('activates on a plain click, keeping the browser from following the link', () => {
    const onAction = vi.fn();
    render(<Tree aria-label="Pages" nodes={NODES} defaultExpandedIds={['docs']} onAction={onAction} onMove={vi.fn()} />);
    expect(pressClick(link('Intro'))).toBe(false);
    expect(onAction).toHaveBeenCalledWith('intro', expect.objectContaining({ metaKey: false }));
  });

  it('leaves focus on the row a plain click activates, not on its link, so the row\'s keys still work', () => {
    render(<Tree aria-label="Pages" nodes={NODES} defaultExpandedIds={['docs']} onMove={vi.fn()} />);
    act(() => link('Intro').focus());
    pressClick(link('Intro'));
    expect(document.activeElement).toBe(item('Intro'));
  });

  it.each([{ metaKey: true }, { ctrlKey: true }, { altKey: true }])('leaves a click with %o to the browser', (mods) => {
    const onAction = vi.fn();
    render(<Tree aria-label="Pages" nodes={NODES} defaultExpandedIds={['docs']} onAction={onAction} onMove={vi.fn()} />);
    expect(pressClick(link('Intro'), mods)).toBe(true);
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe('Tree rows with an href and controls', () => {
  it('leaves a click on a control in the row to the control', () => {
    const onAction = vi.fn();
    render(
      <Tree
        aria-label="Pages" onAction={onAction}
        nodes={[{ id: 'a', label: 'A', href: '#/a', controls: <input type="checkbox" aria-label="Show A" /> }]}
      />,
    );
    const box = screen.getByRole('checkbox', { name: 'Show A' });
    box.focus();
    fireEvent.click(box);
    expect(box).toBeChecked();
    expect(box).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe('Tree rows with an href and controls, whose link holds the label alone', () => {
  const nodes: TreeNode[] = [
    { id: 'a', label: 'A', href: '#/a', controls: <span role="button" aria-label="Star">*</span> },
    { id: 'b', label: 'B' },
  ];
  const row = () => screen.getByRole('row', { name: 'A' });
  const anchor = () => within(row()).getByRole('link');

  it('follows no link from a control, under any click', () => {
    render(<Tree aria-label="Pages" nodes={nodes} />);
    const star = screen.getByRole('button', { name: 'Star' });
    expect(anchor()).toHaveAttribute('href', '#/a');
    expect(anchor().contains(star)).toBe(false);
    expect(star.closest('a')).toBeNull();
  });

  it('activates and focuses the row once on a plain click, and leaves a modified one to the browser', () => {
    const onAction = vi.fn();
    render(<Tree aria-label="Pages" nodes={nodes} onAction={onAction} />);
    expect(clickLeaves(screen.getByText('A'))).toBe(false);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(row()).toHaveFocus();
    expect(clickLeaves(screen.getByText('A'), { metaKey: true })).toBe(true);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('starts a drag from the link, capturing the pointer only then', () => {
    render(<Tree aria-label="Pages" nodes={nodes} onMove={vi.fn()} />);
    const tree = screen.getByRole('treegrid');
    const capture = tree.setPointerCapture = vi.fn();
    tree.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(screen.getByText('A'), { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    expect(capture).not.toHaveBeenCalled();
    fireEvent.pointerMove(document, { pointerId: 1, buttons: 1, clientX: 10, clientY: 60 });
    expect(document.querySelector('[data-dragging]')).not.toBeNull();
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 10, clientY: 60 });
  });
});

describe('Tree current rows', () => {
  it('marks a current row with aria-current, and no other', () => {
    render(<Tree aria-label="Pages" nodes={[{ id: 'a', label: 'A', current: true }, { id: 'b', label: 'B' }]} />);
    expect(item('A')).toHaveAttribute('aria-current', 'true');
    expect(item('B')).not.toHaveAttribute('aria-current');
  });
});
