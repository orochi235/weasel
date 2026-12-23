import { describe, expect, it } from 'vitest';
import { byComponent, indexEntries, pageIds, primaryFile } from './indexPages';
import type { IndexEntry } from './types';

const entry = (title: string, name: string, tags?: string[], file = '/x.stories.tsx'): IndexEntry => ({
  id: `${title}--${name}`,
  title,
  name,
  exportName: name,
  file,
  ...(tags ? { tags } : {}),
});

describe('indexEntries', () => {
  it('gives an index page the tags every story of its component carries', () => {
    const [page, other] = indexEntries([
      entry('ui/A', 'One', ['gallery', 'x']),
      entry('ui/A', 'Two', ['gallery']),
      entry('ui/B', 'One', ['gallery']),
      entry('ui/B', 'Two'),
    ]);
    expect(page?.tags).toEqual(['gallery']);
    expect(other).not.toHaveProperty('tags');
  });
});

describe('titles differing only in case or punctuation', () => {
  it('get one index page, as their story ids already share one prefix', () => {
    const pages = indexEntries([entry('labkit/Lab', 'One'), entry('Labkit/Lab', 'Two'), entry('ui/Color Field', 'A'), entry('ui/Color-Field', 'B')]);
    expect(pages.map((p) => p.id)).toEqual(['labkit-lab:index', 'ui-color-field:index']);
  });
});

describe('titles alike whose metas name ids of their own', () => {
  const field = { ...entry('ui/Color Field', 'Basic', undefined, '/a.stories.tsx'), metaId: 'color-field' };
  const legacy = { ...entry('ui/Color-Field', 'Basic', undefined, '/b.stories.tsx'), metaId: 'color-field-legacy' };

  it('get a page each, by the ids their stories are made from', () => {
    expect(indexEntries([field, legacy]).map((p) => [p.id, p.title])).toEqual([
      ['color-field:index', 'ui/Color Field'],
      ['color-field-legacy:index', 'ui/Color-Field'],
    ]);
  });

  it('share a page where the ids match, and a title keeps one page whichever of its files names an id', () => {
    expect(indexEntries([field, { ...legacy, metaId: 'Color Field' }]).map((p) => p.id)).toEqual(['color-field:index']);
    const own = entry('ui/Bar', 'Own', undefined, '/Bar.stories.tsx');
    const lab = { ...entry('ui/Bar', 'Lab', undefined, '/BarArc.stories.tsx'), metaId: 'bar-arc' };
    expect(indexEntries([lab, own]).map((p) => p.id)).toEqual(['ui-bar:index']);
  });

  it('keep their page ids where the index holds the pages too', () => {
    const stories = [field, legacy];
    expect(pageIds([...indexEntries(stories), ...stories])).toEqual(pageIds(stories));
  });
});

describe('a title several files share', () => {
  const lab = entry('ui/Bar', 'OnAnArc', ['lab'], '/c/Bar/lab/BarArc.stories.tsx');
  const own = entry('ui/Bar', 'Default', undefined, '/c/Bar/Bar.stories.tsx');

  it("is spoken for by the file named for the title's last segment, else by the first", () => {
    expect(primaryFile('ui/Bar', [lab.file, own.file])).toBe(own.file);
    expect(primaryFile('ui/Bar', [lab.file, '/c/Other.stories.tsx'])).toBe(lab.file);
  });

  it('lists that file first, and its index page takes the file and description from it', () => {
    const described = { ...own, componentDescription: 'A bar.', componentName: 'Bar' };
    const other = entry('ui/Tabs', 'Default');
    expect(byComponent([lab, other, described]).map((e) => e.id)).toEqual([described.id, lab.id, other.id]);
    const [page] = indexEntries([{ ...lab, componentDescription: 'A lab.' }, described]);
    expect(page).toMatchObject({ file: own.file, componentDescription: 'A bar.', componentName: 'Bar' });
    expect(page).not.toHaveProperty('tags');
  });
});

describe('a title whose last segment has spaces or separators', () => {
  it("is spoken for by the file named for it without them", () => {
    const files = ['/c/lab/ColorFieldArc.stories.tsx', '/c/ColorField.stories.tsx'];
    expect(primaryFile('ui/Color Field', files)).toBe(files[1]);
    expect(primaryFile('ui/color-field', files)).toBe(files[1]);
    expect(primaryFile('ui/Color_Field', files)).toBe(files[1]);
  });
});
