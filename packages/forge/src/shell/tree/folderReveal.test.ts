import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { IndexEntry } from '../../story/types';
import { librariesFrom } from '../../story/library';
import { buildComponents, componentNodes } from './buildComponents';
import { buildTree, titleFacts } from './buildTree';
import { foldKeysToward, revealedRowIn, useRowScroll } from './folderReveal';
import { foldKeyOf } from './treeRows';

const entry = (title: string, name: string): IndexEntry => ({
  id: `${title.toLowerCase().replaceAll('/', '-')}--${name.toLowerCase()}`,
  title,
  name,
  exportName: name,
  file: `/${title}.stories.tsx`,
});

describe('revealedRowIn', () => {
  it('reveals a component whose lone story was hoisted by that story’s row, not its parent folder', () => {
    const lone = entry('ui/KeyDiagram', 'KeyDiagram');
    const tree = buildTree([lone, entry('ui/Button', 'Primary'), entry('ui/Button', 'Ghost')]);
    const found = revealedRowIn('ui/KeyDiagram', ['tree'], () => tree);
    expect(found?.node).toMatchObject({ kind: 'story', entry: { id: lone.id } });
    expect(found?.ancestors.map((folder) => folder.path)).toEqual(['ui']);
  });

  it('reveals a folder a gallery was folded into by the gallery’s row', () => {
    const gallery = (title: string): IndexEntry => ({ ...entry(title, 'Default'), tags: ['gallery'] });
    const nodes = componentNodes(buildComponents([gallery('ui/Cursors/Gallery'), gallery('ui/Icons/Gallery')], librariesFrom()));
    const found = revealedRowIn('ui/Cursors', ['gallery'], () => nodes);
    expect(found?.node).toMatchObject({ kind: 'folder', label: 'Cursors', path: 'ui/Cursors/Gallery' });
  });

  it('reveals a folder a one-story gallery was folded into by the story hoisted in its place', () => {
    const gallery = (title: string, name: string): IndexEntry => ({ ...entry(title, name), tags: ['gallery'] });
    const nodes = componentNodes(buildComponents([gallery('ui/Cursors/Gallery', 'Gallery'), gallery('ui/Icons/Gallery', 'Proof')], librariesFrom()));
    const found = revealedRowIn('ui/Cursors', ['gallery'], () => nodes);
    expect(found?.node).toMatchObject({ kind: 'story', label: 'Cursors', folded: 'ui/Cursors' });
    expect(found?.ancestors).toEqual([]);
  });

  it('reveals the folder at a path two packages share that holds the story the crumb was clicked from', () => {
    const at = (title: string, pkg: string): IndexEntry => ({ ...entry(title, 'Default'), file: `/packages/${pkg}/${title}.stories.tsx` });
    const libraries = librariesFrom([
      { path: '/packages/a/', label: 'a' },
      { path: '/packages/b/', label: 'b' },
    ]);
    const [inA, inB] = [at('ui/X', 'a'), at('ui/Gallery', 'b')];
    const nodes = componentNodes(buildComponents([inA, at('X', 'a'), inB, at('Gallery', 'b')], libraries));
    for (const [story, scope] of [[inA, 'a'], [inB, 'b']] as const) {
      expect(revealedRowIn('ui', ['components'], () => nodes, story.id)?.node).toMatchObject({ kind: 'folder', path: 'ui', scope });
    }
  });

  it('reveals the row the story sits in though an earlier view has another at the path', () => {
    const button = [entry('Kit/Button', 'Primary'), { ...entry('Kit/Button', 'Permutations'), tags: ['gallery'] }];
    const lists = { components: buildTree([button[0]!]), gallery: buildTree([button[1]!]) };
    const views = ['components', 'gallery'] as const;
    expect(revealedRowIn('Kit/Button', views, (view) => lists[view], button[1]!.id)?.view).toBe('gallery');
    expect(revealedRowIn('Kit/Button', views, (view) => lists[view])?.view).toBe('components');
  });

  it('reveals the component whose index page the crumb is of', () => {
    const at = (title: string, name: string): IndexEntry => ({ ...entry(title, name), metaId: 'shared' });
    const nodes = buildTree([at('a/X', 'One'), at('a/X', 'Two'), at('b/X', 'Three'), at('b/X', 'Four')]);
    const page = nodes.flatMap((node) => (node.kind === 'folder' ? node.children : [])).find((node) => node.kind === 'folder' && node.index);
    const id = page?.kind === 'folder' ? page.index!.id : '';
    for (const path of ['a/X', 'b/X']) expect(revealedRowIn(path, ['tree'], () => nodes, id)?.node).toMatchObject({ kind: 'folder', path });
  });

  it('reveals a folder by its folder row', () => {
    const tree = buildTree([entry('ui/Button', 'Primary'), entry('ui/Button', 'Ghost')]);
    const found = revealedRowIn('ui/Button', ['tree'], () => tree);
    expect(found?.node).toMatchObject({ kind: 'folder', path: 'ui/Button' });
  });
});

describe('foldKeysToward', () => {
  const kinds = (story: IndexEntry, ...rest: IndexEntry[]) => [story, { ...story, id: `${story.id}-2`, name: 'Second' }, ...rest];

  it('opens the folder a component is listed in, not one of the package its story file is in', () => {
    const libraries = librariesFrom([
      { path: '/packages/ui/', label: 'ui' },
      { path: '/packages/labkit/', label: 'labkit' },
    ]);
    const extra = { ...entry('ui/Bar', 'Extra'), file: '/packages/labkit/extra.stories.tsx' };
    const nodes = componentNodes(buildComponents([
      { ...entry('ui/Bar', 'Default'), file: '/packages/ui/Bar.stories.tsx' }, extra,
      { ...entry('other/Bar', 'Default'), file: '/packages/ui/other.stories.tsx' },
    ], libraries));
    const keys = foldKeysToward(extra.id, nodes);
    const folder = nodes.find((node) => node.kind === 'folder' && node.path === 'ui');
    expect(folder?.kind === 'folder' && keys?.has(foldKeyOf(folder))).toBe(true);
  });

  it('opens every component that shares the index page, and what each sits in', () => {
    const shared = (title: string) => kinds({ ...entry(title, 'One'), metaId: 'shared' });
    const stories = [...shared('Kit/Button'), ...shared('Other/Buttons')];
    const page = titleFacts(stories).get('Other/Buttons')!.page.id;
    expect([...foldKeysToward(page, buildTree(stories))!].sort()).toEqual(['Kit', 'Kit/Button', 'Other', 'Other/Buttons']);
  });

  it('has nothing to say of a story no row shows', () => {
    expect(foldKeysToward('gone--default', buildTree([entry('ui/Button', 'Primary')]))).toBeUndefined();
  });
});

describe('useRowScroll', () => {
  const treeWith = (ids: string[]) => {
    const tree = document.createElement('ul');
    for (const id of ids) {
      const item = document.createElement('li');
      item.dataset.treeId = id;
      const row = document.createElement('div');
      row.scrollIntoView = vi.fn();
      item.append(row);
      tree.append(item);
    }
    return tree;
  };

  it('scrolls to a row that renders on a later commit', () => {
    const ref = { current: treeWith([]) };
    const { result, rerender } = renderHook(() => useRowScroll(ref));
    result.current.scrollTo('folder:a');
    rerender();
    ref.current = treeWith(['folder:a']);
    rerender();
    expect(ref.current.querySelector('div')!.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('never scrolls to a row asked for before a cancel', () => {
    const ref = { current: treeWith([]) };
    const { result, rerender } = renderHook(() => useRowScroll(ref));
    result.current.scrollTo('folder:a');
    rerender();
    result.current.cancel();
    ref.current = treeWith(['folder:a']);
    rerender();
    expect(ref.current.querySelector('div')!.scrollIntoView).not.toHaveBeenCalled();
  });
});
