import { Fragment, type ReactNode } from 'react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { Tree, type TreeNode } from './Tree';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** The markup, less the ids React makes up. */
const markup = (el: HTMLElement) => el.innerHTML.replace(/_r_\w+?_/g, 'id');

// What a slot holds while the condition its caller wrote is false.
const NOTHINGS: [string, ReactNode][] = [
  ['false', false],
  ['an empty string', ''],
  ['an array of only those', [false, null]],
  ['a fragment of only those', <Fragment key="f">{false}{undefined}</Fragment>],
];

describe.each(NOTHINGS)('a node whose slots are %s', (_, nothing) => {
  const leaf: TreeNode = { id: 'a', label: 'A', leading: nothing, trailing: nothing, controls: nothing, tooltip: nothing };

  it('is drawn as one with none', () => {
    const { container } = renderWithIcons(<Tree aria-label="T" nodes={[{ id: 'a', label: 'A' }]} />);
    const plain = markup(container);
    cleanup();
    expect(markup(renderWithIcons(<Tree aria-label="T" nodes={[leaf]} />).container)).toBe(plain);
  });

  it('opens no tooltip', () => {
    vi.useFakeTimers();
    renderWithIcons(<Tree aria-label="T" nodes={[leaf]} />);
    fireEvent.pointerEnter(screen.getByRole('treeitem').firstElementChild!);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('keeps the disclosure mark of a branch that folds by its `leading`', () => {
    const { container } = renderWithIcons(<Tree aria-label="T" foldBy="leading" nodes={[{ ...leaf, children: [] }]} />);
    expect(container.querySelector('[data-tree-twisty]')).not.toBeEmptyDOMElement();
  });
});

it('is a treegrid for controls folded out of view', () => {
  const nodes: TreeNode[] = [{ id: 'g', label: 'G', controls: false, children: [{ id: 'x', label: 'X', controls: <button type="button">Go</button> }] }];
  renderWithIcons(<Tree aria-label="T" nodes={nodes} />);
  expect(screen.getByRole('treegrid')).toBeInTheDocument();
});
