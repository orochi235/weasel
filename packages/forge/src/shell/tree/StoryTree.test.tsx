import { breadcrumb } from '../breadcrumb';
import { createMemoryAdapter, Lab, type LabContribution, type StorageAdapter } from '@weasel-js/labkit';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatRoute } from '../../route/url';
import { indexEntries, indexId } from '../../story/indexPages';
import { LibrariesContext, librariesFrom } from '../../story/library';
import type { IndexEntry } from '../../story/types';
import { installResizeObserver } from '../labHarness';
import { useStoryRegistry } from '../useStoryRegistry';
import { StoryTree } from './StoryTree';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

installResizeObserver();

const entry = (title: string, name: string): IndexEntry => ({
  id: `${title.toLowerCase().replaceAll('/', '-')}--${name.toLowerCase()}`,
  title,
  name,
  exportName: name,
  file: '/x.stories.tsx',
});

const primary = entry('Kit/Button', 'Primary');
const ghost = entry('Kit/Button', 'Ghost');
const slider = entry('Kit/Slider', 'Default');
const index = [primary, ghost, slider];
const withIndexPages = [...index, ...indexEntries(index)];
const buttonIndex = withIndexPages.find((e) => e.id === indexId('Kit/Button')) as IndexEntry;

const treeOf = (stories: readonly IndexEntry[]): LabContribution[] => [
  { id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={stories} /> },
];
const tree = treeOf(index);
/** The stories with a second package beside Kit, so Kit can be turned off. */
const twoPackages = treeOf([...index, entry('Extra/Widget', 'Default')]);

function Harness({ storage, chrome = tree }: { storage: StorageAdapter; chrome?: LabContribution[] }) {
  const { instruments } = useStoryRegistry(withIndexPages, { frameUrl: '/frame.html' });
  return (
    <Lab
      instruments={instruments}
      opening={[slider.id]}
      labChrome={chrome}
      addTrial={false}
      storageKey="tree-test"
      storage={storage}
    />
  );
}

const trialsOf = (e: IndexEntry) => screen.queryAllByRole('region', { name: `Trial ${breadcrumb(e)}` });
const allTrials = () => screen.queryAllByRole('region', { name: /^Trial / });

/** Mounts the lab and switches the sidebar to the folder tree, which these tests exercise. */
async function mount(storage: StorageAdapter = createMemoryAdapter(), chrome = tree) {
  const view = renderWithIcons(<Harness storage={storage} chrome={chrome} />);
  const treeEl = await screen.findByRole('tree', { name: 'Stories' });
  fireEvent.click(screen.getByRole('radio', { name: 'Tree' }));
  return { treeEl, view };
}

/** The fold mark on a folder's own row, which folds it without opening its index page. */
const foldOf = (folder: HTMLElement) => folder.querySelector(':scope > :first-child > [data-tree-twisty]') as HTMLElement;

/** A row's accessible name: its label, then any badges after it. */
const named = (label: string) => new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: |$)`);

/** Clicks a row, as a pointer would: on the row itself, not the treeitem around it and its subtree. */
const press = (label: string, init?: MouseEventInit) =>
  fireEvent.click(screen.getByRole('treeitem', { name: named(label) }).firstElementChild as HTMLElement, init);

/** Folders open by their fold marks, so no index page loads on the way to a story. */
function openFolder(label: string) {
  const folder = screen.getByRole('treeitem', { name: named(label) });
  if (folder.getAttribute('aria-expanded') !== 'true') fireEvent.click(foldOf(folder));
}

const item = (scope: HTMLElement, name: string) => within(scope).getByRole('treeitem', { name: named(name) });

afterEach(() => {
  history.replaceState(null, '', '/');
  vi.useRealTimers();
  vi.restoreAllMocks();
  // jsdom has no scrollIntoView; the reveal tests install one.
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

describe('StoryTree', () => {
  it('lists components until another view is chosen', async () => {
    renderWithIcons(<Harness storage={createMemoryAdapter()} />);
    await screen.findByRole('tree', { name: 'Stories' });
    expect(screen.getByRole('radio', { name: 'Components' })).toHaveAttribute('aria-checked', 'true');
  });

  it('grays out Gallery in a project with no galleries', async () => {
    renderWithIcons(<Harness storage={createMemoryAdapter()} />);
    await screen.findByRole('tree', { name: 'Stories' });
    expect(screen.getByRole('radio', { name: 'Gallery' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Components' })).toBeEnabled();
  });

  it('shows Components when the stored view is a gallery the project lacks', async () => {
    const backing = new Map<string, unknown>();
    const first = renderWithIcons(<Harness storage={createMemoryAdapter(backing)} />);
    await screen.findByRole('tree', { name: 'Stories' });
    fireEvent.click(screen.getByRole('radio', { name: 'Tree' }));
    await waitFor(() => expect([...backing.values()]).toContain('tree'));
    first.unmount();
    for (const key of backing.keys()) if (key.includes('fg-tree-view')) backing.set(key, 'gallery');
    renderWithIcons(<Harness storage={createMemoryAdapter(backing)} />);
    await screen.findByRole('tree', { name: 'Stories' });
    expect(screen.getByRole('radio', { name: 'Components' })).toHaveAttribute('aria-checked', 'true');
  });

  it('heads itself "Stories" and lists top-level folders', async () => {
    const { treeEl } = await mount();
    expect(screen.getByRole('heading', { name: 'Stories' })).toBeInTheDocument();
    expect(item(treeEl, 'Kit')).toHaveAttribute('aria-expanded', 'false');
  });

  it('nests each open folder’s group inside the folder’s own item', async () => {
    const { treeEl } = await mount();
    openFolder('Kit');
    const kit = item(treeEl, 'Kit');
    const groups = within(treeEl).getAllByRole('group');
    expect(groups).toHaveLength(1);
    expect(kit).toContainElement(groups[0] as HTMLElement);
    expect(within(groups[0] as HTMLElement).getByRole('treeitem', { name: named('Button') })).toBeInTheDocument();
  });

  it('narrows to matching stories and their folders as the filter is typed', async () => {
    const { treeEl } = await mount();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Filter stories' }), { target: { value: 'ghost' } });
    const names = within(treeEl)
      .getAllByRole('treeitem')
      .map((el) => el.getAttribute('aria-level'));
    expect(names).toEqual(['1', '2', '3']);
    expect(item(treeEl, 'Ghost')).toBeInTheDocument();
  });

  it('leaves fold state alone when a folder is clicked or toggled while the filter forces it open', async () => {
    const { treeEl } = await mount();
    openFolder('Kit');
    const filter = screen.getByRole('searchbox', { name: 'Filter stories' });
    fireEvent.change(filter, { target: { value: 'ghost' } });
    fireEvent.click(within(item(treeEl, 'Kit')).getAllByText('Kit')[0] as HTMLElement);
    fireEvent.change(filter, { target: { value: '' } });
    expect(item(treeEl, 'Kit')).toHaveAttribute('aria-expanded', 'true');

    fireEvent.change(filter, { target: { value: 'ghost' } });
    act(() => item(treeEl, 'Kit').focus());
    fireEvent.keyDown(item(treeEl, 'Kit'), { key: 'Enter' });
    fireEvent.change(filter, { target: { value: '' } });
    expect(item(treeEl, 'Kit')).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps a folder open across a remount of the lab', async () => {
    const backing = new Map<string, unknown>();
    const first = await mount(createMemoryAdapter(backing));
    openFolder('Kit');
    expect(item(first.treeEl, 'Kit')).toHaveAttribute('aria-expanded', 'true');
    first.view.unmount();
    await waitFor(() => expect([...backing.keys()].some((key) => key.includes('fg-tree-open'))).toBe(true));
    const second = await mount(createMemoryAdapter(backing));
    expect(item(second.treeEl, 'Kit')).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows a breadcrumb’s folder in the tree, switching to the view that has it', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWithIcons(<Harness storage={createMemoryAdapter()} />);
    const treeEl = await screen.findByRole('tree', { name: 'Stories' });
    const [title] = trialsOf(slider);
    fireEvent.click(within(title as HTMLElement).getByRole('button', { name: 'Kit' }));
    expect(screen.getByRole('radio', { name: 'Tree' })).toHaveAttribute('aria-checked', 'true');
    const kit = item(treeEl, 'Kit');
    expect(kit).toHaveAttribute('aria-expanded', 'true');
    expect(kit).toHaveAttribute('tabindex', '0');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('opens a component’s index page from its breadcrumb, as its row would', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWithIcons(<Harness storage={createMemoryAdapter()} />);
    await screen.findByRole('tree', { name: 'Stories' });
    const [title] = trialsOf(slider);
    fireEvent.click(within(title as HTMLElement).getByRole('button', { name: 'Slider' }));
    const sliderIndex = indexId('Kit/Slider');
    await waitFor(() => expect(location.hash).toBe(formatRoute({ story: sliderIndex, params: {} })));
  });

  it('opens a component folder and runs its index page when its row is clicked', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { treeEl } = await mount();
    openFolder('Kit');
    const button = item(treeEl, 'Button');
    fireEvent.click(within(button).getByText('Button'));
    await waitFor(() => expect(trialsOf(buttonIndex)).toHaveLength(1));
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(allTrials()).toHaveLength(1);
    expect(location.hash).toBe(formatRoute({ story: buttonIndex.id, params: {} }));
    expect(button).toHaveAttribute('aria-current', 'true');
    expect(within(within(button).getByRole('group')).getAllByRole('treeitem').map((el) => el.textContent)).toEqual([
      'Primary',
      'Ghost',
    ]);
    expect(document.querySelector('.fg-route-miss')).toBeNull();

    fireEvent.click(within(button).getByText('Button'));
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes a component its selection opened once the selection moves on, and keeps one opened by hand', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { treeEl } = await mount();
    openFolder('Kit');
    fireEvent.click(within(item(treeEl, 'Button')).getByText('Button'));
    await waitFor(() => expect(item(treeEl, 'Button')).toHaveAttribute('aria-expanded', 'true'));
    fireEvent.click(within(item(treeEl, 'Slider')).getByText('Slider'));
    await waitFor(() => expect(item(treeEl, 'Slider')).toHaveAttribute('aria-expanded', 'true'));
    expect(item(treeEl, 'Button')).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(foldOf(item(treeEl, 'Button')));
    fireEvent.click(within(item(treeEl, 'Button')).getByText('Button'));
    await waitFor(() => expect(location.hash).toBe(formatRoute({ story: buttonIndex.id, params: {} })));
    expect(item(treeEl, 'Slider')).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(within(item(treeEl, 'Slider')).getByText('Slider'));
    await waitFor(() => expect(item(treeEl, 'Slider')).toHaveAttribute('aria-expanded', 'true'));
    expect(item(treeEl, 'Button')).toHaveAttribute('aria-expanded', 'true');
  });

  it('lets a selection open a component that was closed by hand', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { treeEl } = await mount();
    openFolder('Kit');
    fireEvent.click(foldOf(item(treeEl, 'Button')));
    fireEvent.click(foldOf(item(treeEl, 'Button')));
    expect(item(treeEl, 'Button')).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(within(item(treeEl, 'Button')).getByText('Button'));
    await waitFor(() => expect(item(treeEl, 'Button')).toHaveAttribute('aria-expanded', 'true'));
  });

  it('folds a component with its fold mark alone, running nothing', async () => {
    const { treeEl } = await mount();
    openFolder('Kit');
    const button = item(treeEl, 'Button');
    fireEvent.click(foldOf(button));
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(foldOf(button));
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(trialsOf(buttonIndex)).toHaveLength(0);
    expect(trialsOf(slider)).toHaveLength(1);
  });

  it('toggles a folder no component owns when its row is clicked', async () => {
    const { treeEl } = await mount();
    const kit = item(treeEl, 'Kit');
    fireEvent.click(within(kit).getByText('Kit'));
    expect(kit).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(within(kit).getByText('Kit'));
    expect(kit).toHaveAttribute('aria-expanded', 'false');
  });

  it('makes a one-story component a folder in the components view', async () => {
    const view = renderWithIcons(<Harness storage={createMemoryAdapter()} />);
    const treeEl = await screen.findByRole('tree', { name: 'Stories' });
    const sliderRow = item(treeEl, 'Slider');
    expect(sliderRow).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(foldOf(sliderRow));
    const group = within(item(treeEl, 'Slider')).getByRole('group');
    expect(within(group).getAllByRole('treeitem').map((el) => el.textContent)).toEqual(['Default']);
    view.unmount();
  });

  it('runs a clicked story in the focused trial, and sets the route', async () => {
    await mount();
    openFolder('Kit');
    openFolder('Button');
    press('Ghost');
    await waitFor(() => expect(trialsOf(ghost)).toHaveLength(1));
    expect(trialsOf(slider)).toHaveLength(0);
    expect(allTrials()).toHaveLength(1);
    expect(location.hash).toBe(`#/${ghost.id}`);
    expect(screen.getByRole('treeitem', { name: named('Ghost') })).toHaveAttribute('aria-current', 'true');
  });

  it('reveals the focused trial when it already runs the clicked story', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    await mount();
    openFolder('Kit');
    openFolder('Slider');
    expect(trialsOf(slider)).toHaveLength(1);
    press('Default');
    expect(trialsOf(slider)).toHaveLength(1);
    expect(trialsOf(slider)[0]).toHaveClass('fg-flash');
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('stops flashing a revealed trial after 600 ms', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    await mount();
    openFolder('Kit');
    openFolder('Slider');
    vi.useFakeTimers();
    press('Default');
    const trial = trialsOf(slider)[0] as HTMLElement;
    act(() => vi.advanceTimersByTime(599));
    expect(trial).toHaveClass('fg-flash');
    act(() => vi.advanceTimersByTime(1));
    expect(trial).not.toHaveClass('fg-flash');
  });

  it('opens another trial on a shift-click, which later clicks then run in', async () => {
    await mount();
    openFolder('Kit');
    openFolder('Slider');
    openFolder('Button');
    press('Default', { shiftKey: true });
    await waitFor(() => expect(trialsOf(slider)).toHaveLength(2));
    press('Ghost');
    await waitFor(() => expect(trialsOf(ghost)).toHaveLength(1));
    expect(trialsOf(slider)).toHaveLength(1);
  });

  it('runs a clicked story in the trial last pointed at', async () => {
    await mount();
    openFolder('Kit');
    openFolder('Button');
    press('Ghost', { shiftKey: true });
    await waitFor(() => expect(trialsOf(ghost)).toHaveLength(1));
    fireEvent.pointerDown(trialsOf(slider)[0] as HTMLElement);
    press('Primary');
    await waitFor(() => expect(trialsOf(primary)).toHaveLength(1));
    expect(trialsOf(slider)).toHaveLength(0);
    expect(trialsOf(ghost)).toHaveLength(1);
  });

  it('leaves a cmd- or ctrl-click to the browser', async () => {
    await mount();
    openFolder('Kit');
    openFolder('Button');
    // A browser opens a modified click in a new tab; jsdom navigates this page a task later, past
    // afterEach's URL reset, and the next test inherits the route. So record what the tree left, then cancel.
    const left: boolean[] = [];
    const record = (event: MouseEvent) => {
      left.push(!event.defaultPrevented);
      event.preventDefault();
    };
    document.addEventListener('click', record);
    press('Ghost', { metaKey: true });
    press('Ghost', { ctrlKey: true });
    document.removeEventListener('click', record);
    expect(left).toEqual([true, true]);
    expect(trialsOf(ghost)).toHaveLength(0);
  });

  describe('keyboard', () => {
    const tabStops = (treeEl: HTMLElement) => treeEl.querySelectorAll('[tabindex="0"]');

    it('keeps exactly one item in the tab order as focus moves', async () => {
      const { treeEl } = await mount();
      expect(tabStops(treeEl)).toHaveLength(1);
      const kit = item(treeEl, 'Kit');
      expect(kit).toHaveAttribute('tabindex', '0');
      act(() => kit.focus());
      fireEvent.keyDown(kit, { key: 'ArrowRight' });
      fireEvent.keyDown(kit, { key: 'ArrowDown' });
      const button = item(treeEl, 'Button');
      expect(button).toHaveAttribute('tabindex', '0');
      expect(kit).toHaveAttribute('tabindex', '-1');
      expect(tabStops(treeEl)).toHaveLength(1);
    });

    it('moves down and up through visible items, and to the ends with Home and End', async () => {
      const { treeEl } = await mount();
      const kit = item(treeEl, 'Kit');
      act(() => kit.focus());
      fireEvent.keyDown(kit, { key: 'ArrowRight' });
      fireEvent.keyDown(kit, { key: 'ArrowDown' });
      const button = item(treeEl, 'Button');
      expect(button).toHaveFocus();
      fireEvent.keyDown(button, { key: 'ArrowUp' });
      expect(kit).toHaveFocus();
      fireEvent.keyDown(kit, { key: 'End' });
      expect(item(treeEl, 'Slider')).toHaveFocus();
      fireEvent.keyDown(item(treeEl, 'Slider'), { key: 'Home' });
      expect(kit).toHaveFocus();
    });

    it('expands a folder with ArrowRight, then moves into it', async () => {
      const { treeEl } = await mount();
      const kit = item(treeEl, 'Kit');
      act(() => kit.focus());
      fireEvent.keyDown(kit, { key: 'ArrowRight' });
      expect(kit).toHaveAttribute('aria-expanded', 'true');
      fireEvent.keyDown(kit, { key: 'ArrowRight' });
      expect(item(treeEl, 'Button')).toHaveFocus();
    });

    it('collapses an open folder with ArrowLeft, and moves to the parent from a child', async () => {
      const { treeEl } = await mount();
      openFolder('Kit');
      openFolder('Button');
      const primaryItem = item(treeEl, 'Primary');
      act(() => primaryItem.focus());
      fireEvent.keyDown(primaryItem, { key: 'ArrowLeft' });
      const button = item(treeEl, 'Button');
      expect(button).toHaveFocus();
      fireEvent.keyDown(button, { key: 'ArrowLeft' });
      expect(button).toHaveAttribute('aria-expanded', 'false');
    });

    it('toggles a folder with Enter', async () => {
      const { treeEl } = await mount();
      const kit = item(treeEl, 'Kit');
      act(() => kit.focus());
      fireEvent.keyDown(kit, { key: 'Enter' });
      expect(kit).toHaveAttribute('aria-expanded', 'true');
      fireEvent.keyDown(kit, { key: 'Enter' });
      expect(kit).toHaveAttribute('aria-expanded', 'false');
    });

    it('opens a component and runs its index page with Enter', async () => {
      const { treeEl } = await mount();
      openFolder('Kit');
      const button = item(treeEl, 'Button');
      act(() => button.focus());
      fireEvent.keyDown(button, { key: 'Enter' });
      await waitFor(() => expect(trialsOf(buttonIndex)).toHaveLength(1));
      expect(button).toHaveAttribute('aria-expanded', 'true');
    });

    it('opens a story’s trial with Space', async () => {
      const { treeEl } = await mount();
      openFolder('Kit');
      openFolder('Button');
      const primaryItem = item(treeEl, 'Primary');
      act(() => primaryItem.focus());
      fireEvent.keyDown(primaryItem, { key: ' ' });
      await waitFor(() => expect(trialsOf(primary)).toHaveLength(1));
    });

    it('opens another trial with Shift+Enter', async () => {
      const { treeEl } = await mount();
      openFolder('Kit');
      openFolder('Slider');
      const defaultItem = item(treeEl, 'Default');
      act(() => defaultItem.focus());
      fireEvent.keyDown(defaultItem, { key: 'Enter', shiftKey: true });
      await waitFor(() => expect(trialsOf(slider)).toHaveLength(2));
    });
  });

  it('opens the routed component in the components view, and leaves the others shut', async () => {
    history.replaceState(null, '', `/#/${ghost.id}`);
    renderWithIcons(<Harness storage={createMemoryAdapter()} />);
    const treeEl = await screen.findByRole('tree', { name: 'Stories' });
    expect(item(treeEl, 'Button')).toHaveAttribute('aria-expanded', 'true');
    expect(item(treeEl, 'Slider')).toHaveAttribute('aria-expanded', 'false');
  });

  it('tints the badge of a library the project gave a tint, and leaves any other on low emphasis', async () => {
    const uiEntry = { ...entry('ui/Badge', 'Default'), file: '/repo/packages/ui/src/Badge.stories.tsx' };
    const tagged = [uiEntry, slider];
    const contribution: LabContribution[] = [
      { id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={tagged} /> },
    ];
    function Tagged() {
      const { instruments } = useStoryRegistry(tagged, { frameUrl: '/frame.html' });
      return (
        <Lab
          instruments={instruments}
          opening={[slider.id]}
          labChrome={contribution}
          addTrial={false}
          storageKey="tree-tone-test"
          storage={createMemoryAdapter()}
        />
      );
    }
    const libraries = librariesFrom([{ path: '/packages/ui/', label: 'ui', tint: { ref: 'swatch-amber' } }]);
    renderWithIcons(
      <LibrariesContext.Provider value={libraries}>
        <Tagged />
      </LibrariesContext.Provider>,
    );
    const packages = await screen.findByRole('group', { name: 'Packages' });
    const tags = Array.from(packages.querySelectorAll<HTMLElement>('.fg-tree__tag'));
    const tag = (label: string) => tags.find((t) => t.textContent === label) as HTMLElement;
    const [ui, kit] = [tag('ui'), tag('Kit')];
    expect(ui.style.getPropertyValue('--wzl-tint')).toBe('var(--wzl-swatch-amber)');
    expect(kit.hasAttribute('data-tint')).toBe(false);
    expect(kit.dataset.emphasis).toBe('low');
  });

  it('opens only the routed library’s folder where two libraries each have one at the path', async () => {
    const at = (title: string, pkg: string): IndexEntry => ({ ...entry(title, 'Default'), file: `/packages/${pkg}/${title}.stories.tsx` });
    const routedEntry = at('ui/x', 'a');
    const stories = [routedEntry, at('x', 'a'), at('ui/Gallery', 'b'), at('Gallery', 'b')];
    const contribution: LabContribution[] = [
      { id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={stories} /> },
    ];
    function Scoped() {
      const { instruments } = useStoryRegistry(stories, { frameUrl: '/frame.html' });
      return (
        <Lab instruments={instruments} opening={[]} labChrome={contribution} addTrial={false} storageKey="tree-scope-test" storage={createMemoryAdapter()} />
      );
    }
    history.replaceState(null, '', `/#/${routedEntry.id}`);
    const libraries = librariesFrom([
      { path: '/packages/a/', label: 'a' },
      { path: '/packages/b/', label: 'b' },
    ]);
    renderWithIcons(
      <LibrariesContext.Provider value={libraries}>
        <Scoped />
      </LibrariesContext.Provider>,
    );
    const treeEl = await screen.findByRole('tree', { name: 'Stories' });
    expect(within(treeEl).getAllByRole('treeitem', { name: /^ui / })).toHaveLength(2);
    expect(item(treeEl, 'ui a')).toHaveAttribute('aria-expanded', 'true');
    expect(item(treeEl, 'ui b')).toHaveAttribute('aria-expanded', 'false');
  });

  it('names a route that matches no story', async () => {
    history.replaceState(null, '', `/#/no-such--story`);
    await mount();
    expect(document.querySelector('.fg-route-miss')?.textContent).toContain('no-such--story');
  });

  it('does not call a story missing when only the package filter hides it', async () => {
    history.replaceState(null, '', `/#/${primary.id}`);
    await mount(createMemoryAdapter(), twoPackages);
    const packages = await screen.findByRole('group', { name: 'Packages' });
    fireEvent.click(within(packages).getByRole('button', { name: 'Kit' }));
    await waitFor(() => expect(screen.queryByRole('treeitem', { name: named('Kit') })).toBeNull());
    expect(document.querySelector('.fg-route-miss')).toBeNull();
  });

  it('lists the packages as toggle badges, and keeps one turned off across a remount', async () => {
    const backing = new Map<string, unknown>();
    const first = await mount(createMemoryAdapter(backing), twoPackages);
    const chip = () => within(screen.getByRole('group', { name: 'Packages' })).getByRole('button', { name: 'Kit' });
    expect(chip()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(chip());
    expect(chip()).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(screen.queryByRole('treeitem', { name: named('Kit') })).toBeNull());
    first.view.unmount();
    await waitFor(() => expect([...backing.keys()].some((key) => key.includes('fg-tree-libraries'))).toBe(true));
    renderWithIcons(<Harness storage={createMemoryAdapter(backing)} chrome={twoPackages} />);
    await screen.findByRole('group', { name: 'Packages' });
    expect(chip()).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('treeitem', { name: named('Kit') })).toBeNull();
  });

  it('turns a hidden package back on to show a breadcrumb’s folder in it', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { treeEl } = await mount(createMemoryAdapter(), twoPackages);
    const chip = () => within(screen.getByRole('group', { name: 'Packages' })).getByRole('button', { name: 'Kit' });
    fireEvent.click(chip());
    await waitFor(() => expect(screen.queryByRole('treeitem', { name: named('Kit') })).toBeNull());
    const [title] = trialsOf(slider);
    fireEvent.click(within(title as HTMLElement).getByRole('button', { name: 'Kit' }));
    expect(chip()).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(item(treeEl, 'Kit')).toHaveAttribute('aria-expanded', 'true'));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('turns every package on when the last one on is turned off', async () => {
    await mount(createMemoryAdapter(), twoPackages);
    const packages = await screen.findByRole('group', { name: 'Packages' });
    const chip = (name: string) => within(packages).getByRole('button', { name });
    fireEvent.click(chip('Extra'));
    fireEvent.click(chip('Kit'));
    expect(chip('Kit')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Extra')).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('StoryTree galleries', () => {
  const gallery: IndexEntry = { ...entry('Kit/Everything', 'All'), tags: ['gallery'] };
  const permutations: IndexEntry = { ...entry('Kit/Button', 'Permutations'), tags: ['gallery'] };
  const tagged = [primary, permutations, gallery];
  const pages = [...tagged, ...indexEntries(tagged)];
  const chrome: LabContribution[] = [
    { id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={tagged} /> },
  ];
  function GalleryHarness() {
    const { instruments } = useStoryRegistry(pages, { frameUrl: '/frame.html' });
    return (
      <Lab
        instruments={instruments}
        opening={[primary.id]}
        labChrome={chrome}
        addTrial={false}
        storageKey="tree-gallery"
        storage={createMemoryAdapter()}
      />
    );
  }

  it.each(['Components', 'Tree'])('leaves galleries out of the %s view', async (view) => {
    renderWithIcons(<GalleryHarness />);
    await screen.findByRole('tree', { name: 'Stories' });
    fireEvent.click(screen.getByRole('radio', { name: view }));
    if (view === 'Tree') openFolder('Kit');
    const button = screen.getByRole('treeitem', { name: named('Button') });
    if (button.getAttribute('aria-expanded') !== 'true') fireEvent.click(foldOf(button));
    expect(screen.queryByRole('treeitem', { name: named('Everything') })).toBeNull();
    expect(item(button, 'Primary')).toBeTruthy();
    expect(within(button).queryByRole('treeitem', { name: 'Permutations' })).toBeNull();
  });

  it('grays out Components and Tree in a project of only galleries, and lists the galleries', async () => {
    const only = [permutations, gallery];
    const onlyChrome: LabContribution[] = [
      { id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={only} /> },
    ];
    function OnlyGalleries() {
      const { instruments } = useStoryRegistry([...only, ...indexEntries(only)], { frameUrl: '/frame.html' });
      return (
        <Lab
          instruments={instruments}
          opening={[gallery.id]}
          labChrome={onlyChrome}
          addTrial={false}
          storageKey="tree-only-galleries"
          storage={createMemoryAdapter()}
        />
      );
    }
    renderWithIcons(<OnlyGalleries />);
    await screen.findByRole('tree', { name: 'Stories' });
    expect(screen.getByRole('radio', { name: 'Components' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Tree' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Gallery' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('treeitem', { name: named('Everything') })).toBeTruthy();
  });

  it('lists every gallery, and only galleries, in the Gallery view', async () => {
    renderWithIcons(<GalleryHarness />);
    await screen.findByRole('tree', { name: 'Stories' });
    fireEvent.click(screen.getByRole('radio', { name: 'Gallery' }));
    const button = screen.getByRole('treeitem', { name: named('Button') });
    if (button.getAttribute('aria-expanded') !== 'true') fireEvent.click(foldOf(button));
    expect(item(button, 'Permutations')).toBeTruthy();
    expect(within(button).queryByRole('treeitem', { name: 'Primary' })).toBeNull();
    expect(screen.getByRole('treeitem', { name: named('Everything') })).toBeTruthy();
  });
});

describe('StoryTree labs', () => {
  const sweep: IndexEntry = { ...entry('Kit/Arc', 'Sweep'), tags: ['lab'] };
  const spokes: IndexEntry = { ...entry('Kit/Arc', 'Spokes'), tags: ['lab'] };
  const tagged = [primary, ghost, sweep, spokes];
  const chrome: LabContribution[] = [
    { id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={tagged} /> },
  ];
  function LabHarness() {
    const { instruments } = useStoryRegistry([...tagged, ...indexEntries(tagged)], { frameUrl: '/frame.html' });
    return (
      <Lab
        instruments={instruments}
        opening={[primary.id]}
        labChrome={chrome}
        addTrial={false}
        storageKey="tree-labs"
        storage={createMemoryAdapter()}
      />
    );
  }

  it('marks a lab, and each of its stories, with a Lab badge', async () => {
    renderWithIcons(<LabHarness />);
    await screen.findByRole('tree', { name: 'Stories' });
    const arc = screen.getByRole('treeitem', { name: named('Arc') });
    const button = screen.getByRole('treeitem', { name: named('Button') });
    const badge = (row: HTMLElement) => row.querySelector(':scope > :first-child .fg-tree__lab');
    expect(badge(arc)?.textContent).toBe('Lab');
    expect(badge(button)).toBeNull();
    if (arc.getAttribute('aria-expanded') !== 'true') fireEvent.click(foldOf(arc));
    expect(within(arc).getByRole('treeitem', { name: /^Sweep/ }).querySelector('.fg-tree__lab')?.textContent).toBe('Lab');
    if (button.getAttribute('aria-expanded') !== 'true') fireEvent.click(foldOf(button));
    expect(item(button, 'Primary').querySelector('.fg-tree__lab')).toBeNull();
  });
});

describe('StoryTree folders sharing a path', () => {
  it('lists the folders two libraries open at one path as rows of their own (found by buildComponents.pbt)', async () => {
    const at = (title: string, file: string): IndexEntry => ({ ...entry(title, 'Default'), file });
    const ui = '/packages/ui/x.stories.tsx';
    const labkit = '/packages/labkit/x.stories.tsx';
    const shared = [at('ui/x', ui), at('x', ui), at('ui/Gallery', labkit), at('Gallery', labkit)];
    const chrome: LabContribution[] = [{ id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={shared} /> }];
    function Shared() {
      const { instruments } = useStoryRegistry([...shared, ...indexEntries(shared)], { frameUrl: '/frame.html' });
      return <Lab instruments={instruments} opening={[shared[0]!.id]} labChrome={chrome} addTrial={false} storageKey="tree-shared" storage={createMemoryAdapter()} />;
    }
    const libraries = librariesFrom([{ path: '/packages/ui/', label: 'ui' }, { path: '/packages/labkit/', label: 'labkit' }]);
    const error = vi.spyOn(console, 'error');
    renderWithIcons(
      <LibrariesContext.Provider value={libraries}>
        <Shared />
      </LibrariesContext.Provider>,
    );
    const treeEl = await screen.findByRole('tree', { name: 'Stories' });
    const folders = within(treeEl).getAllByRole('treeitem', { name: named('ui') }).filter((el) => el.getAttribute('aria-level') === '1');
    expect(folders).toHaveLength(2);
    for (const folder of folders) if (folder.getAttribute('aria-expanded') !== 'true') fireEvent.click(foldOf(folder));
    const held = folders.map((folder) => within(within(folder).getByRole('group')).getAllByRole('treeitem', { name: /^(x|Gallery)/ }).map((el) => named('x').test(el.textContent ?? '') ? 'x' : 'Gallery'));
    expect(held.flat().sort()).toEqual(['Gallery', 'x']);
    expect(error.mock.calls.filter(([m]) => String(m).includes('same key'))).toEqual([]);
  });

  it('folds each of two folders sharing a path on its own', async () => {
    const at = (title: string, file: string): IndexEntry => ({ ...entry(title, 'Default'), file });
    const ui = '/packages/ui/x.stories.tsx';
    const labkit = '/packages/labkit/x.stories.tsx';
    const shared = [at('ui/x', ui), at('x', ui), at('ui/Gallery', labkit), at('Gallery', labkit)];
    const chrome: LabContribution[] = [{ id: 'fg-stories', region: 'sidebar', render: (ctx) => <StoryTree ctx={ctx} index={shared} /> }];
    function Shared() {
      const { instruments } = useStoryRegistry([...shared, ...indexEntries(shared)], { frameUrl: '/frame.html' });
      return <Lab instruments={instruments} opening={[]} labChrome={chrome} addTrial={false} storageKey="tree-shared-folds" storage={createMemoryAdapter()} />;
    }
    const libraries = librariesFrom([{ path: '/packages/ui/', label: 'ui' }, { path: '/packages/labkit/', label: 'labkit' }]);
    renderWithIcons(
      <LibrariesContext.Provider value={libraries}>
        <Shared />
      </LibrariesContext.Provider>,
    );
    const treeEl = await screen.findByRole('tree', { name: 'Stories' });
    const folders = () => within(treeEl).getAllByRole('treeitem', { name: named('ui') }).filter((el) => el.getAttribute('aria-level') === '1');
    expect(folders()).toHaveLength(2);
    const open = () => folders().map((folder) => folder.getAttribute('aria-expanded'));
    expect(open()).toEqual(['false', 'false']);
    fireEvent.click(foldOf(folders()[0]!));
    expect(open()).toEqual(['true', 'false']);
    fireEvent.click(foldOf(folders()[1]!));
    fireEvent.click(foldOf(folders()[0]!));
    expect(open()).toEqual(['false', 'true']);
  });
});
