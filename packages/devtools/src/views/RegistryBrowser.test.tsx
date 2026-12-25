import { Profiler } from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, screen, fireEvent, within } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { RegistryBrowser, type RegistryBrowserPick, type RegistryBrowserProps, type RegistryCategory } from './RegistryBrowser';

afterEach(cleanup);

const CATEGORIES: readonly RegistryCategory[] = [
  {
    id: 'ops',
    label: 'Ops',
    entries: [
      { id: 'rect', label: 'useRectTool' },
      { id: 'ellipse', label: 'useEllipseTool' },
    ],
  },
  { id: 'icons', label: 'Icons', entries: [{ id: 'delete', label: 'Delete' }] },
];

const RECT: RegistryBrowserPick = { category: 'ops', id: 'rect' };
const DELETE: RegistryBrowserPick = { category: 'icons', id: 'delete' };

const item = (name: string | RegExp) => screen.getByRole('treeitem', { name });
const queryItem = (name: string | RegExp) => screen.queryByRole('treeitem', { name });
const filter = (value: string) => fireEvent.change(screen.getByRole('textbox', { name: 'Filter registry' }), { target: { value } });

function browser(over: Partial<RegistryBrowserProps> = {}) {
  return <RegistryBrowser categories={CATEGORIES} selected={null} onSelectionChange={() => {}} detail={null} {...over} />;
}

describe('RegistryBrowser', () => {
  it('renders the categories as collapsed branches of a tree, with their counts', () => {
    renderWithIcons(browser());
    expect(screen.getByRole('tree', { name: 'Registry' })).toBeTruthy();
    expect(item('Ops 2')).toHaveAttribute('aria-expanded', 'false');
    expect(item('Icons 1')).toHaveAttribute('aria-level', '1');
  });

  it('opens the categories named in defaultOpen', () => {
    renderWithIcons(browser({ defaultOpen: ['icons'] }));
    expect(item(/^Icons/)).toHaveAttribute('aria-expanded', 'true');
    expect(item(/^Ops/)).toHaveAttribute('aria-expanded', 'false');
  });

  const GROUPED: readonly RegistryCategory[] = [
    { id: 'tools', label: 'Tools', group: { id: 'g', label: 'Live' }, entries: [{ id: 'a', label: 'alpha' }, { id: 'b', label: 'beta' }] },
    { id: 'deps', label: 'Deps', group: { id: 'g', label: 'Live' }, entries: [{ id: 'c', label: 'gamma' }, { id: 'd', label: 'delta' }, { id: 'e', label: 'epsilon' }] },
  ];

  it('opens a grouped category named in defaultOpen along with its group', () => {
    renderWithIcons(browser({ categories: GROUPED, defaultOpen: ['tools'] }));
    expect(item(/^Live/)).toHaveAttribute('aria-expanded', 'true');
    expect(item(/^Tools/)).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens the group of a defaultOpen category that arrives after mount', () => {
    const { rerender } = renderWithIcons(browser({ categories: [], defaultOpen: ['tools'] }));
    rerender(browser({ categories: GROUPED, defaultOpen: ['tools'] }));
    expect(item(/^Live/)).toHaveAttribute('aria-expanded', 'true');
    expect(item(/^Tools/)).toHaveAttribute('aria-expanded', 'true');
  });

  it('badges a group with the entries under it, filtered or not', () => {
    renderWithIcons(browser({ categories: GROUPED }));
    expect(item('Live 5')).toBeTruthy();
    filter('alpha');
    expect(item('Live 1')).toBeTruthy();
  });

  it('expands a category on click and shows its entries', () => {
    renderWithIcons(browser());
    fireEvent.click(screen.getByText('Ops'));
    expect(item(/^Ops/)).toHaveAttribute('aria-expanded', 'true');
    const group = within(item(/^Ops/)).getByRole('group');
    expect(within(group).getByRole('treeitem', { name: 'useRectTool' })).toHaveAttribute('aria-level', '2');
    expect(within(group).getByRole('treeitem', { name: 'useEllipseTool' })).toBeTruthy();
  });

  it('expands a category from the keyboard', () => {
    renderWithIcons(browser());
    const ops = item(/^Ops/);
    act(() => ops.focus());
    fireEvent.keyDown(ops, { key: 'ArrowRight' });
    expect(ops).toHaveAttribute('aria-expanded', 'true');
    expect(item('useRectTool')).toBeTruthy();
  });

  it('narrows to the matching entries and opens their categories', () => {
    renderWithIcons(browser());
    filter('rect');
    expect(item(/^Ops/)).toHaveAttribute('aria-expanded', 'true');
    expect(item('useRectTool')).toBeTruthy();
    expect(queryItem('useEllipseTool')).toBeNull();
    expect(queryItem(/^Icons/)).toBeNull();
  });

  it('counts only the entries the filter leaves in a category', () => {
    renderWithIcons(browser());
    filter('rect');
    expect(item('Ops 1')).toBeTruthy();
    filter('');
    expect(item('Ops 2')).toBeTruthy();
  });

  it('matches an entry by its extra match text', () => {
    renderWithIcons(browser({ categories: [{ id: 'ops', label: 'Ops', entries: [{ id: 'rect', label: 'useRectTool', match: ['quad'] }] }] }));
    filter('quad');
    expect(item('useRectTool')).toBeTruthy();
  });

  it('matches an accented label typed composed or decomposed alike', () => {
    renderWithIcons(browser({ categories: [{ id: 'ops', label: 'Ops', entries: [{ id: 'cafe', label: 'Cafe\u0301' }] }] }));
    filter('café');
    expect(item('Cafe\u0301')).toBeTruthy();
  });

  it('keeps categories open while filtering, and restores the unfiltered state after', () => {
    renderWithIcons(browser());
    filter('e');
    fireEvent.click(screen.getByText('Ops'));
    expect(item(/^Ops/)).toHaveAttribute('aria-expanded', 'true');
    filter('');
    expect(item(/^Ops/)).toHaveAttribute('aria-expanded', 'false');
  });

  it('calls onSelectionChange when an entry is clicked, and marks the selected entry', () => {
    const onSelectionChange = vi.fn();
    const { rerender } = renderWithIcons(browser({ onSelectionChange }));
    fireEvent.click(screen.getByText('Ops'));
    fireEvent.click(screen.getByText('useRectTool'));
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    expect(onSelectionChange).toHaveBeenCalledWith(RECT);
    rerender(browser({ onSelectionChange, selected: RECT }));
    expect(item('useRectTool')).toHaveAttribute('aria-selected', 'true');
    expect(item('useEllipseTool')).toHaveAttribute('aria-selected', 'false');
  });

  it('never commits the selected entry’s category closed', () => {
    const expanded: (string | null)[] = [];
    renderWithIcons(
      <Profiler id="tree" onRender={() => { expanded.push(queryItem(/^Icons/)?.getAttribute('aria-expanded') ?? null); }}>
        {browser({ selected: DELETE })}
      </Profiler>,
    );
    expect(expanded.length).toBeGreaterThan(0);
    expect(expanded.every((v) => v === 'true')).toBe(true);
  });

  it('leaves a collapsed category shut until the selection moves into it again', () => {
    const { rerender } = renderWithIcons(browser({ selected: DELETE }));
    fireEvent.click(screen.getByText('Icons'));
    expect(item(/^Icons/)).toHaveAttribute('aria-expanded', 'false');
    rerender(browser({ selected: { ...DELETE } }));
    expect(item(/^Icons/)).toHaveAttribute('aria-expanded', 'false');
    rerender(browser({ selected: RECT }));
    rerender(browser({ selected: DELETE }));
    expect(item(/^Icons/)).toHaveAttribute('aria-expanded', 'true');
  });

  it('reopens a collapsed category when the selection moves to another of its entries', () => {
    const { rerender } = renderWithIcons(browser({ selected: RECT }));
    fireEvent.click(screen.getByText('Ops'));
    expect(item(/^Ops/)).toHaveAttribute('aria-expanded', 'false');
    rerender(browser({ selected: { category: 'ops', id: 'ellipse' } }));
    expect(item(/^Ops/)).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows an entry’s trailing content in its row', () => {
    renderWithIcons(browser({
      categories: [{ id: 'ops', label: 'Ops', entries: [{ id: 'rect', label: 'useRectTool', trailing: <span>9</span> }, { id: 'ellipse', label: 'useEllipseTool' }] }],
    }));
    fireEvent.click(screen.getByText('Ops'));
    expect(item('useRectTool 9')).toBeTruthy();
    expect(item('useEllipseTool')).toBeTruthy();
  });

  it('renders the detail beside the tree', () => {
    renderWithIcons(browser({ detail: <p>Entry detail</p> }));
    expect(screen.getByText('Entry detail')).toBeTruthy();
  });
});

describe('RegistryBrowser — grouped categories', () => {
  const grouped: readonly RegistryCategory[] = [
    { id: 'shape', label: 'Shape', group: { id: 'traits', label: 'Traits' }, entries: [{ id: 'rect', label: 'rect' }] },
    { id: 'properties', label: 'Properties', group: { id: 'traits', label: 'Traits' }, entries: [{ id: 'rect', label: 'rect' }] },
  ];

  it('renders the group as a collapsed branch; children hidden by default', () => {
    renderWithIcons(browser({ categories: grouped }));
    expect(item('Traits 2')).toHaveAttribute('aria-expanded', 'false');
    expect(queryItem(/^Shape/)).toBeNull();
    expect(queryItem(/^Properties/)).toBeNull();
  });

  it('counts only the categories the filter leaves in a group', () => {
    const mixed = [...grouped, { id: 'style', label: 'Style', group: { id: 'traits', label: 'Traits' }, entries: [{ id: 'fill', label: 'fill' }] }];
    renderWithIcons(browser({ categories: mixed }));
    expect(item('Traits 3')).toBeTruthy();
    filter('fill');
    expect(item('Traits 1')).toBeTruthy();
  });

  it('expands the group on click and reveals its child categories, still closed', () => {
    renderWithIcons(browser({ categories: grouped }));
    fireEvent.click(screen.getByText('Traits'));
    expect(item(/^Shape/)).toHaveAttribute('aria-level', '2');
    expect(item(/^Properties/)).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryAllByRole('treeitem', { name: 'rect' }).length).toBe(0);
  });

  it('opens the group and the category when an entry inside them is selected', () => {
    renderWithIcons(browser({ categories: grouped, selected: { category: 'properties', id: 'rect' } }));
    expect(item(/^Traits/)).toHaveAttribute('aria-expanded', 'true');
    expect(item(/^Properties/)).toHaveAttribute('aria-expanded', 'true');
    expect(item('rect')).toHaveAttribute('aria-level', '3');
    expect(item('rect')).toHaveAttribute('aria-selected', 'true');
  });

  it('opens the new group when a refresh moves the selected category into it', () => {
    const moved = (group: { id: string; label: string }): RegistryCategory[] => [
      { id: 'shape', label: 'Shape', group: { id: 'traits', label: 'Traits' }, entries: [{ id: 'rect', label: 'rect' }] },
      { id: 'style', label: 'Style', group, entries: [{ id: 'fill', label: 'fill' }] },
    ];
    const pick = { category: 'style', id: 'fill' };
    const { rerender } = renderWithIcons(browser({ categories: moved({ id: 'traits', label: 'Traits' }), selected: pick }));
    expect(item('fill')).toHaveAttribute('aria-selected', 'true');
    rerender(browser({ categories: moved({ id: 'looks', label: 'Looks' }), selected: pick }));
    expect(item(/^Looks/)).toHaveAttribute('aria-expanded', 'true');
    expect(item('fill')).toHaveAttribute('aria-selected', 'true');
  });

  it('leaves a closed group shut when a refresh keeps the selected entry in place', () => {
    const pick = { category: 'properties', id: 'rect' };
    const { rerender } = renderWithIcons(browser({ categories: grouped, selected: pick }));
    fireEvent.click(screen.getByText('Traits'));
    expect(item(/^Traits/)).toHaveAttribute('aria-expanded', 'false');
    rerender(browser({ categories: grouped.map((c) => ({ ...c })), selected: { ...pick } }));
    expect(item(/^Traits/)).toHaveAttribute('aria-expanded', 'false');
  });

  it("picks the entry clicked when one category's id and entry id join to another's", () => {
    const onSelectionChange = vi.fn();
    const categories: RegistryCategory[] = [
      { id: 'a/b', label: 'AB', entries: [{ id: 'c', label: 'first' }] },
      { id: 'a', label: 'A', entries: [{ id: 'b/c', label: 'second' }] },
    ];
    renderWithIcons(browser({ categories, defaultOpen: ['a/b', 'a'], onSelectionChange }));
    fireEvent.click(screen.getByText('first'));
    expect(onSelectionChange).toHaveBeenLastCalledWith({ category: 'a/b', id: 'c' });
  });

  it('filters on its own text when given onFilterChange without filter, and reports each edit', () => {
    const heard: string[] = [];
    renderWithIcons(browser({ onFilterChange: (next) => heard.push(next) }));
    filter('ellipse');
    expect(screen.getByRole('textbox', { name: 'Filter registry' })).toHaveValue('ellipse');
    expect(queryItem(/useRectTool/)).toBeNull();
    expect(heard).toEqual(['ellipse']);
  });
});

describe('RegistryBrowser — scrolling to the selection', () => {
  function spyScroll() {
    const scrolled: string[] = [];
    const proto = Element.prototype as unknown as Record<string, unknown>;
    const had = Object.prototype.hasOwnProperty.call(proto, 'scrollIntoView');
    const before = proto.scrollIntoView;
    proto.scrollIntoView = function (this: Element) { scrolled.push(this.textContent ?? ''); };
    return { scrolled, restore: () => { if (had) proto.scrollIntoView = before; else delete proto.scrollIntoView; } };
  }

  it('scrolls to a pick made before its categories arrive, once they do', () => {
    const spy = spyScroll();
    try {
      const { rerender } = renderWithIcons(browser({ categories: [], selected: DELETE }));
      expect(spy.scrolled).toEqual([]);
      rerender(browser({ selected: DELETE }));
      expect(spy.scrolled).toEqual(['Delete']);
    } finally { spy.restore(); }
  });

  it('does not scroll again when a refresh keeps the same pick', () => {
    const spy = spyScroll();
    try {
      const { rerender } = renderWithIcons(browser({ selected: DELETE }));
      expect(spy.scrolled).toEqual(['Delete']);
      rerender(browser({ categories: CATEGORIES.map((c) => ({ ...c })), selected: { ...DELETE } }));
      expect(spy.scrolled).toEqual(['Delete']);
    } finally { spy.restore(); }
  });

  it('scrolls to a pick hidden by the filter once the filter shows it', () => {
    const spy = spyScroll();
    try {
      const { rerender } = renderWithIcons(browser());
      filter('rect');
      rerender(browser({ selected: DELETE }));
      expect(spy.scrolled).toEqual([]);
      filter('');
      expect(spy.scrolled).toEqual(['Delete']);
    } finally { spy.restore(); }
  });
});

