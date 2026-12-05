import { describe, expect, it } from 'vitest';
import type { IndexEntry } from '../../story/types';
import { buildTree } from './buildTree';
import { revealedRowIn } from './folderReveal';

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

  it('reveals a folder by its folder row', () => {
    const tree = buildTree([entry('ui/Button', 'Primary'), entry('ui/Button', 'Ghost')]);
    const found = revealedRowIn('ui/Button', ['tree'], () => tree);
    expect(found?.node).toMatchObject({ kind: 'folder', path: 'ui/Button' });
  });
});
