import { describe, it, expect } from 'vitest';
import { librariesFrom } from '../../story/library';
import { buildComponents as build, componentNodes, filterComponents, librariesIn } from './buildComponents';
import type { TreeNode } from './buildTree';
import { viewNodesFor } from './sidebarViews';
import type { IndexEntry } from '../../story/types';

const entry = (title: string, name: string, file: string): IndexEntry => ({
  id: `${title}--${name}`.toLowerCase(),
  title,
  name,
  exportName: name,
  file,
});

const UI = '/repo/packages/ui/src/components/Button/Button.stories.tsx';
const LABKIT = '/repo/packages/labkit/src/primitives/JobProgress.stories.tsx';

const LIBRARIES = librariesFrom([
  { path: '/packages/ui/', label: 'ui' },
  { path: '/packages/labkit/', label: 'labkit' },
]);
const buildComponents = (index: readonly IndexEntry[]) => build(index, LIBRARIES);

describe('buildComponents', () => {
  it('gives a row the tags all its stories carry, not its first story’s', () => {
    const [row] = buildComponents([
      { ...entry('ui/Legend', 'AllMarks', UI), tags: ['gallery'] },
      entry('ui/Legend', 'Empty', UI),
    ]);
    expect(row?.index).not.toHaveProperty('tags');
  });

  it('tags a component with its primary file’s library, as its index page shows it, not its first story’s', () => {
    const [row] = buildComponents([
      entry('ui/Button', 'Helper', '/repo/packages/labkit/src/lab/ButtonHelper.stories.tsx'),
      entry('ui/Button', 'Primary', UI),
    ]);
    expect(row?.index?.file).toBe(UI);
    expect(row?.library).toBe('ui');
  });

  it('collapses every title into one alphabetical list, stories kept', () => {
    const rows = buildComponents([
      entry('ui/Foundations/Button', 'Default', UI),
      entry('ui/Foundations/Button', 'Disabled', UI),
      entry('Primitives/Checkbox', 'Default', UI),
      entry('labkit/Primitives/JobProgress', 'Default', LABKIT),
    ]);
    expect(rows.map((r) => `${r.label} [${r.library}]`)).toEqual([
      'Button [ui]',
      'Checkbox [ui]',
      'JobProgress [labkit]',
    ]);
    expect(rows[0].entries.map((e) => e.name)).toEqual(['Default', 'Disabled']);
  });
});

describe('filterComponents', () => {
  const rows = buildComponents([
    entry('ui/Foundations/Button', 'Default', UI),
    entry('ui/Foundations/Button', 'Disabled', UI),
    entry('labkit/Primitives/JobProgress', 'Running', LABKIT),
  ]);

  it('returns everything for an empty query', () => {
    expect(filterComponents(rows, '  ')).toHaveLength(2);
  });

  it('finds a decomposed story name by its composed spelling', () => {
    const accented = buildComponents([entry('ui/Foundations/Button', 'Cafe\u0301', UI)]);
    expect(filterComponents(accented, 'café').flatMap((r) => r.entries.map((e) => e.name))).toEqual(['Cafe\u0301']);
  });

  it('matches on the library tag', () => {
    expect(filterComponents(rows, 'labkit').map((r) => r.label)).toEqual(['JobProgress']);
  });

  it('keeps only the matching stories when the component itself does not match', () => {
    const got = filterComponents(rows, 'disabled');
    expect(got).toHaveLength(1);
    expect(got[0].entries.map((e) => e.name)).toEqual(['Disabled']);
  });
});

describe('componentNodes', () => {
  it('lists a component whose one story restates its name as that story, tagged as the component', () => {
    const nodes = componentNodes(
      buildComponents([
        entry('labkit/Heading control', 'Heading Control', LABKIT),
        entry('ui/Button', 'Button', UI),
        entry('ui/Button', 'Ghost', UI),
      ]),
    );
    expect(nodes.map((n) => (n.kind === 'story' ? `story ${n.label} ${n.tag}` : `folder ${n.label}`))).toEqual([
      'folder Button',
      'story Heading control labkit',
    ]);
  });

  /** Folders as `label/`, stories as their row label, nested as arrays. */
  const shape = (nodes: readonly TreeNode[]): unknown[] =>
    nodes.map((node) =>
      node.kind === 'folder'
        ? { [`${node.label}/${node.index ? '+' : ''}`]: shape(node.children) }
        : (node.label ?? node.entry.name),
    );

  it('makes every component a folder carrying its index page, one story or many', () => {
    const nodes = componentNodes(
      buildComponents([
        entry('ui/Foundations/Button', 'Default', UI),
        entry('ui/Foundations/Button', 'Disabled', UI),
        entry('labkit/Primitives/JobProgress', 'Running', LABKIT),
      ]),
    );
    expect(shape(nodes)).toEqual([
      { 'Button/+': ['Default', 'Disabled'] },
      { 'JobProgress/+': ['Running'] },
    ]);
    expect(nodes[0]?.kind === 'folder' && nodes[0].index?.id).toBe('ui-foundations-button:index');
  });

  it('keeps the index page of a component the filter names, and not of one matched only by a story', () => {
    const rows = buildComponents([
      entry('ui/Foundations/Button', 'Default', UI),
      entry('ui/Foundations/Button', 'Disabled', UI),
    ]);
    expect(shape(componentNodes(filterComponents(rows, 'button')))).toEqual([
      { 'Button/+': ['Default', 'Disabled'] },
    ]);
    expect(shape(componentNodes(filterComponents(rows, 'disabled')))).toEqual([{ 'Button/': ['Disabled'] }]);
  });
});

describe('label disambiguation', () => {
  const UI2 = '/repo/packages/ui/src/components/Icons/Gallery.stories.tsx';

  it('widens colliding labels leftward until they differ', () => {
    const rows = buildComponents([
      entry('ui/Cursors/Gallery', 'Default', UI),
      entry('ui/Icons/Gallery', 'Default', UI2),
      entry('ui/Foundations/Button', 'Default', UI),
    ]);
    const labels = rows.map((r) => r.label).sort();
    expect(labels).toEqual(['Button', 'Cursors/Gallery', 'Icons/Gallery']);
  });

  it('leaves same-named components in different libraries alone — the tag tells them apart', () => {
    const rows = buildComponents([
      entry('ui/Sidebar', 'Default', UI),
      entry('labkit/Primitives/Sidebar', 'Default', LABKIT),
    ]);
    expect(rows.map((r) => [r.label, r.library])).toEqual([
      ['Sidebar', 'labkit'],
      ['Sidebar', 'ui'],
    ]);
  });

  it('widens a label past a whole title of its library, not only past one ending in it (found by buildComponents.pbt)', () => {
    const rows = buildComponents([entry('ui/Gallery/a', 'Default', UI), entry('Gallery/a', 'Default', UI2)]);
    expect(rows.map((r) => r.label).sort()).toEqual(['Gallery/a', 'ui/Gallery/a']);
  });

  it('leaves a unique label alone', () => {
    const rows = buildComponents([entry('ui/Foundations/Button', 'Default', UI)]);
    expect(rows[0].label).toBe('Button');
  });
});

describe('componentNodes', () => {
  it('nests a widened label under a folder per slash', () => {
    const nodes = componentNodes(
      buildComponents([
        entry('ui/Cursors/Gallery', 'Default', UI),
        entry('ui/Icons/Gallery', 'Default', UI),
        entry('ui/Icons/Gallery', 'Dark', UI),
      ]),
    );
    const shape = (list: typeof nodes): unknown[] =>
      list.map((n) =>
        n.kind === 'folder' ? { [`${n.label}${n.tag ? ` [${n.tag}]` : ''}`]: shape(n.children) } : (n.label ?? n.entry.name),
      );
    expect(shape(nodes)).toEqual([
      { 'Cursors [ui]': [{ Gallery: ['Default'] }] },
      { 'Icons [ui]': [{ Gallery: ['Default', 'Dark'] }] },
    ]);
  });
});

describe('componentNodes across libraries', () => {
  it("keeps each library's widened labels in its own folders, though their paths agree (found by buildComponents.pbt)", () => {
    const nodes = componentNodes(
      buildComponents([
        entry('ui/x', 'Default', UI),
        entry('x', 'Default', UI),
        entry('ui/Gallery', 'Default', LABKIT),
        entry('Gallery', 'Default', LABKIT),
      ]),
    );
    const tops = nodes.flatMap((n) => (n.kind === 'folder' && n.label === 'ui' ? [{ tag: n.tag, holds: n.children.map((c) => (c.kind === 'story' ? c.label : c.label)) }] : []));
    expect(tops).toHaveLength(2);
    expect(tops).toEqual(expect.arrayContaining([{ tag: 'labkit', holds: ['Gallery'] }, { tag: 'ui', holds: ['x'] }]));
  });
});

describe('componentNodes sub-pages', () => {
  const shape = (list: readonly TreeNode[]): unknown[] =>
    list.map((n) =>
      n.kind === 'folder' ? { [`${n.label}${n.tag ? ` [${n.tag}]` : ''}`]: shape(n.children) } : (n.label ?? n.entry.name),
    );

  it('nests a component whose title extends another one inside it, ahead of its stories', () => {
    const nodes = componentNodes(
      buildComponents([
        entry('Primitives/Prefs', 'Form', UI),
        entry('Primitives/Prefs/Action rows', 'In a form', UI),
        entry('Primitives/Prefs/Split values', 'Not split', UI),
        entry('Primitives/Checkbox', 'Basic', UI),
      ]),
    );
    expect(shape(nodes)).toEqual([
      { 'Checkbox [ui]': ['Basic'] },
      { 'Prefs [ui]': [{ 'Action rows': ['In a form'] }, { 'Split values': ['Not split'] }, 'Form'] },
    ]);
  });

  it('leaves the sub-page on its own row when a filter dropped the component it extends', () => {
    const rows = buildComponents([entry('Primitives/Prefs', 'Form', UI), entry('Primitives/Prefs/Split values', 'Not split', UI)]);
    expect(shape(componentNodes(filterComponents(rows, 'split')))).toEqual([{ 'Split values [ui]': ['Not split'] }]);
  });

  it('does not nest across libraries', () => {
    const nodes = componentNodes(
      buildComponents([entry('Shared/Panel', 'Default', UI), entry('Shared/Panel/Docked', 'Default', LABKIT)]),
    );
    expect(shape(nodes)).toEqual([{ 'Docked [labkit]': ['Default'] }, { 'Panel [ui]': ['Default'] }]);
  });
});

describe('componentNodes galleries', () => {
  const gallery = (title: string, name: string): IndexEntry => ({ ...entry(title, name, UI), tags: ['gallery'] });
  const shape = (list: readonly TreeNode[]): unknown[] =>
    list.map((n) =>
      n.kind === 'folder'
        ? { [`${n.label}${n.index ? '+' : ''}${n.tag ? ` [${n.tag}]` : ''}`]: shape(n.children) }
        : (n.label ?? n.entry.name),
    );

  it('folds a widened gallery into the folder its label opened, one level above its stories', () => {
    const nodes = componentNodes(
      buildComponents([
        gallery('ui/Cursors/Gallery', 'Hotspots'),
        gallery('ui/Icons/Gallery', 'Proof'),
        gallery('ui/Icons/Gallery', 'Chrome'),
      ]),
    );
    expect(shape(nodes)).toEqual([
      { 'Cursors+ [ui]': ['Hotspots'] },
      { 'Icons+ [ui]': ['Proof', 'Chrome'] },
    ]);
    const [cursors] = nodes;
    expect(cursors?.kind === 'folder' && cursors.path).toBe('ui/Cursors/Gallery');
    expect(cursors?.kind === 'folder' && cursors.index?.id).toBe('ui-cursors-gallery:index');
  });

  it('leaves a widened component that is not a gallery nested under its folder', () => {
    const nodes = componentNodes(
      buildComponents([entry('ui/Cursors/Gallery', 'Default', UI), entry('ui/Icons/Gallery', 'Default', UI)]),
    );
    expect(shape(nodes)).toEqual([
      { 'Cursors [ui]': [{ 'Gallery+': ['Default'] }] },
      { 'Icons [ui]': [{ 'Gallery+': ['Default'] }] },
    ]);
  });
});

describe('librariesIn', () => {
  it('calls a class-based Libraries with its own this', () => {
    class Labels {
      prefix = 'lib:';
      of(entry: { title: string }) { return this.prefix + entry.title.split('/')[0]; }
      tintOf() { return undefined; }
    }
    const index = [{ id: 'a--x', title: 'ui/A', name: 'X', exportName: 'X', file: '/a.stories.tsx' }] as IndexEntry[];
    expect(librariesIn(index, new Labels())).toEqual(['lib:ui']);
  });
});

describe('sidebar pages come from the whole index', () => {
  const UI_BAR = '/repo/packages/ui/src/components/Bar/fields/Bar.stories.tsx';
  const at = (title: string, name: string, file: string, extra: Partial<IndexEntry> = {}): IndexEntry => ({ ...entry(title, name, file), ...extra });
  const pageOf = (nodes: readonly TreeNode[], label: string): string | undefined => {
    for (const node of nodes) {
      if (node.kind !== 'folder') continue;
      if (node.label === label) return node.index?.id;
      const inner = pageOf(node.children, label);
      if (inner) return inner;
    }
    return undefined;
  };

  it('gives a gallery row the page its title has in the whole index, though its primary file is not a gallery', () => {
    const index = [
      at('ui/Bar', 'Primary', UI_BAR, { id: 'bar-main--primary', metaId: 'bar-main' }),
      at('ui/Bar', 'Proof', '/repo/packages/ui/src/components/Bar/BarGallery.stories.tsx', { tags: ['gallery'] }),
    ];
    const nodes = viewNodesFor(index, LIBRARIES, {});
    expect(pageOf(nodes('gallery'), 'Bar')).toBe('bar-main:index');
  });

  it('keeps the page when the package of the primary file is hidden', () => {
    const index = [
      at('ui/Bar', 'Primary', UI_BAR, { id: 'bar-main--primary', metaId: 'bar-main' }),
      at('ui/Bar', 'Arc', '/repo/packages/labkit/src/lab/BarArc.stories.tsx'),
    ];
    const nodes = viewNodesFor(index, LIBRARIES, { ui: true });
    expect(pageOf(nodes('components'), 'Bar')).toBe('bar-main:index');
    expect(pageOf(nodes('tree'), 'Bar')).toBe('bar-main:index');
  });

  it('gives each of two titles sharing a page that page, in both views, each tagged with its own library', () => {
    const index = [
      at('labkit/Lab', 'One', '/repo/packages/labkit/src/Lab.stories.tsx'),
      at('Labkit/Lab', 'Two', '/repo/packages/ui/src/Lab.stories.tsx'),
    ];
    const rows = build(index, LIBRARIES);
    expect(rows.map((row) => [row.path, row.index?.id, row.library])).toEqual([
      ['labkit/Lab', 'labkit-lab:index', 'labkit'],
      ['Labkit/Lab', 'labkit-lab:index', 'ui'],
    ]);
    const tree = viewNodesFor(index, LIBRARIES, {})('tree');
    const pages = tree.map((top) => (top.kind === 'folder' ? pageOf(top.children, 'Lab') : undefined));
    expect(pages).toEqual(['labkit-lab:index', 'labkit-lab:index']);
  });

  it('keeps a gallery folded when a filter by story name drops its page', () => {
    const gallery = (title: string, name: string): IndexEntry => ({ ...entry(title, name, UI), tags: ['gallery'] });
    const rows = buildComponents([gallery('ui/Cursors/Gallery', 'Hotspots'), gallery('ui/Cursors/Gallery', 'Arrows'), gallery('ui/Icons/Gallery', 'Proof')]);
    const nodes = componentNodes(filterComponents(rows, 'hotspots'));
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({ kind: 'folder', label: 'Cursors', path: 'ui/Cursors/Gallery', folded: 'ui/Cursors' });
    expect(nodes[0]?.kind === 'folder' && nodes[0].children.map((c) => c.kind === 'story' && c.entry.name)).toEqual(['Hotspots']);
  });
});

describe('componentNodes order and folders', () => {
  const labels = (nodes: readonly TreeNode[]): unknown[] =>
    nodes.map((n) => (n.kind === 'folder' ? { [n.label]: labels(n.children) } : (n.label ?? n.entry.name)));

  it('sorts a component’s sub-pages by the labels they show', () => {
    const nodes = componentNodes(
      buildComponents([entry('Prefs', 'Form', UI), entry('Prefs/Beta', 'One', UI), entry('Prefs/Zed/Alpha', 'Two', UI)]),
    );
    expect(labels(nodes)).toEqual([{ Prefs: [{ Beta: ['One'] }, { Zed: [{ Alpha: ['Two'] }] }, 'Form'] }]);
  });

  it('nests each widened label under its own folders, leaving none empty', () => {
    const nodes = componentNodes(
      buildComponents([
        entry('ui/x/Icons/Gallery', 'A', UI),
        entry('ui/Cursors/Gallery', 'B', UI),
        entry('ui/x/Icons/Menu', 'C', UI),
        entry('ui/y/Icons/Menu', 'D', UI),
      ]),
    );
    const empty = (list: readonly TreeNode[]): boolean => list.some((n) => n.kind === 'folder' && (n.children.length === 0 || empty(n.children)));
    expect(empty(nodes)).toBe(false);
    expect(labels(nodes)).toEqual([
      { Cursors: [{ Gallery: ['B'] }] },
      { Icons: [{ Gallery: ['A'] }] },
      { x: [{ Icons: [{ Menu: ['C'] }] }] },
      { y: [{ Icons: [{ Menu: ['D'] }] }] },
    ]);
  });
});

describe('filterComponents matches as the tree does', () => {
  const rows = buildComponents([entry('kit/button', 'Ghost', UI), entry('kit/button', 'Primary', UI)]);

  it('finds a story by its title and name together', () => {
    expect(filterComponents(rows, 'button/gh').flatMap((r) => r.entries.map((e) => e.name))).toEqual(['Ghost']);
    expect(filterComponents(rows, 'kit/button/ghost').flatMap((r) => r.entries.map((e) => e.name))).toEqual(['Ghost']);
  });

  it('does not match the title joined to the library', () => {
    expect(filterComponents(rows, 'button/ui')).toEqual([]);
  });
});
