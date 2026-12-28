import { describe, expect, it } from 'vitest';
import { librariesFrom } from '../../story/library';
import type { IndexEntry } from '../../story/types';
import { titleFacts } from './buildTree';
import { unhiddenFor } from './sidebarViews';

const entry = (title: string, file: string): IndexEntry => ({ id: `${title}--default`, title, name: 'Default', exportName: 'Default', file });
const LIBRARIES = librariesFrom([
  { path: '/packages/ui/', label: 'ui' },
  { path: '/packages/labkit/', label: 'labkit' },
]);
const editor = entry('ui/Editor', '/packages/ui/Editor.stories.tsx');
const toolbar = entry('ui/Editor/Toolbar', '/packages/labkit/Toolbar.stories.tsx');

describe('unhiddenFor', () => {
  it('turns on a hidden component’s package though another package shows a story below it', () => {
    expect(unhiddenFor('ui/Editor', [editor, toolbar], LIBRARIES, { ui: true })).toEqual({ ui: false });
  });

  it('turns nothing on when the component is shown', () => {
    expect(unhiddenFor('ui/Editor', [editor, toolbar], LIBRARIES, { labkit: true })).toBeUndefined();
  });

  it('turns on the packages of a folder whose every story is hidden', () => {
    expect(unhiddenFor('ui', [editor, toolbar], LIBRARIES, { ui: true, labkit: true })).toEqual({ ui: false, labkit: false });
    expect(unhiddenFor('ui', [editor, toolbar], LIBRARIES, { ui: true })).toBeUndefined();
  });

  it('turns on the package of the story a crumb was clicked from, or of its index page, though another shows stories there', () => {
    const page = titleFacts([editor, toolbar]).get(toolbar.title)!.page.id;
    for (const from of [toolbar.id, page]) {
      expect(unhiddenFor('ui', [editor, toolbar], LIBRARIES, { labkit: true }, from)).toEqual({ labkit: false });
      expect(unhiddenFor('ui', [editor, toolbar], LIBRARIES, { ui: true }, from)).toBeUndefined();
    }
  });
});
