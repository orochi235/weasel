import { describe, expect, it } from 'vitest';
import { API_EXPORT, type ApiTable } from './api';
import { meta, story } from './define';
import { type BundleEntry, loadIndexBundle } from './indexBundle';
import { indexId } from './indexPages';

const API: ApiTable = { props: [{ name: 'label', type: 'string', required: true }], inherited: [], ref: null };

const entry = (file: string, exportName: string): BundleEntry => ({ id: `ui-chip--${exportName.toLowerCase()}`, title: 'ui/Chip', file, exportName });

const moduleOf = (exportName: string, api?: ApiTable | null): Record<string, unknown> => ({
  default: meta({ title: 'ui/Chip' }),
  [exportName]: story({ render: () => null }),
  ...(api === undefined ? {} : { [API_EXPORT]: api }),
});

const load = (mods: Record<string, Record<string, unknown>>) =>
  loadIndexBundle(indexId('ui/Chip'), {
    index: Object.keys(mods).map((file, i) => entry(file, i === 0 ? 'Basic' : 'More')),
    importOf: async (file) => mods[file] ?? {},
  });

describe('loadIndexBundle', () => {
  it('takes the API from the primary file', async () => {
    const bundle = await load({ '/chip.stories.tsx': moduleOf('Basic', API), '/more.stories.tsx': moduleOf('More') });
    expect(bundle.api).toEqual(API);
  });

  it('keeps null where forge read the file and found no component', async () => {
    expect((await load({ '/chip.stories.tsx': moduleOf('Basic', null) })).api).toBeNull();
  });

  it('has no API where the module carries none', async () => {
    expect((await load({ '/chip.stories.tsx': moduleOf('Basic') })).api).toBeUndefined();
  });
});

describe("the page's render", () => {
  it("is the primary file's, though another file comes first in the index", async () => {
    const own = () => null;
    const other = () => null;
    const bundle = await loadIndexBundle(indexId('ui/Chip'), {
      index: [entry('/lab/ChipArc.stories.tsx', 'Arc'), entry('/Chip.stories.tsx', 'Basic')],
      importOf: async (file) =>
        file === '/Chip.stories.tsx'
          ? { default: meta({ title: 'ui/Chip', index: own }), Basic: story({ render: () => null }) }
          : { default: meta({ title: 'ui/Chip', index: other }), Arc: story({ render: () => null }) },
    });
    expect(bundle.render).toBe(own);
  });

  it.each([
    ['ui/Chip', true],
    ['UI/Chip', false],
  ])("falls back to that of another file titled %s, only where the title is the component's own: %s", async (title, taken) => {
    const other = () => null;
    const bundle = await loadIndexBundle(indexId('ui/Chip'), {
      index: [entry('/Chip.stories.tsx', 'Basic'), { ...entry('/ChipArc.stories.tsx', 'Arc'), title }],
      importOf: async (file) =>
        file === '/Chip.stories.tsx' ? moduleOf('Basic') : { default: meta({ title, index: other }), Arc: story({ render: () => null }) },
    });
    expect(bundle.stories).toHaveLength(2);
    expect(bundle.render).toBe(taken ? other : null);
  });
});

describe('an indexed export the module lacks', () => {
  const index: BundleEntry[] = [
    { ...entry('/chip.stories.tsx', 'Basic'), tags: ['gallery'], description: 'basic' },
    { ...entry('/chip.stories.tsx', 'Gone'), tags: ['gallery', 'lab'], description: 'gone' },
  ];

  it('is left out of the tags, galleries, labs, and descriptions as well as the stories', async () => {
    const bundle = await loadIndexBundle(indexId('ui/Chip'), { index, importOf: async () => moduleOf('Basic') });
    expect(bundle.stories.map((s) => s.exportName)).toEqual(['Basic']);
    expect(bundle.tags).toEqual(['gallery']);
    expect(bundle.galleries).toEqual(['ui-chip--basic']);
    expect(bundle.labs).toEqual([]);
    expect(bundle.descriptions).toEqual({ 'ui-chip--basic': 'basic' });
  });

  it('rejects the page when none of its exports loads', async () => {
    await expect(loadIndexBundle(indexId('ui/Chip'), { index, importOf: async () => ({}) })).rejects.toThrow(
      /has no story export "Basic"/,
    );
  });
});

describe('titles alike whose metas name ids of their own', () => {
  it('load a page each, holding its own stories alone', async () => {
    const source = {
      index: [
        { ...entry('/a.stories.tsx', 'One'), id: 'chip--one', metaId: 'chip' },
        { ...entry('/b.stories.tsx', 'Two'), id: 'chip-old--two', title: 'UI/Chip', metaId: 'chip-old' },
      ],
      importOf: async (file: string) => moduleOf(file === '/a.stories.tsx' ? 'One' : 'Two'),
    };
    const old = await loadIndexBundle('chip-old:index', source);
    expect([old.title, old.stories.map((s) => s.id)]).toEqual(['UI/Chip', ['chip-old--two']]);
    expect((await loadIndexBundle('chip:index', source)).stories.map((s) => s.id)).toEqual(['chip--one']);
  });
});

describe('titles sharing one index page', () => {
  it("load each file's stories under that file's own title", async () => {
    const bundle = await loadIndexBundle(indexId('labkit/Lab'), {
      index: [
        { id: 'labkit-lab--one', title: 'labkit/Lab', file: '/a.stories.tsx', exportName: 'One' },
        { id: 'labkit-lab--two', title: 'Labkit/Lab', file: '/b.stories.tsx', exportName: 'Two' },
      ],
      importOf: async (file) => (file === '/a.stories.tsx' ? { One: story({ render: () => null }) } : { Two: story({ render: () => null }) }),
    });
    expect(bundle.title).toBe('labkit/Lab');
    expect(bundle.stories.map((s) => s.title)).toEqual(['labkit/Lab', 'Labkit/Lab']);
  });
});
