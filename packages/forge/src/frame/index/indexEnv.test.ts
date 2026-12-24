import { describe, expect, it, vi } from 'vitest';
import type { ApiTable } from '../../story/api';
import { meta, story } from '../../story/define';
import { type IndexBundle, loadIndexBundle } from '../../story/indexBundle';
import { indexId } from '../../story/indexPages';
import { indexFile } from '../../vite/indexFile';
import { indexEnvOf } from './indexEnv';

const API: ApiTable = { props: [], inherited: [], ref: null };

const bundleOf = (over: Partial<IndexBundle> = {}): IndexBundle => ({
  title: 'ui/Chip',
  library: 'ui',
  galleries: [],
  labs: [],
  pages: new Map(),
  failures: [],
  stories: [],
  descriptions: {},
  render: null,
  ...over,
});

const inputs = { graph: null, globals: {}, decorators: [], open: vi.fn() };

describe('indexEnvOf', () => {
  it("carries the bundle's API, null included", () => {
    expect(indexEnvOf(bundleOf({ api: API }), inputs).api).toEqual(API);
    expect(indexEnvOf(bundleOf({ api: null }), inputs).api).toBeNull();
  });

  it('gives a gallery no API', () => {
    expect(indexEnvOf(bundleOf({ api: API, tags: ['gallery'] }), inputs).api).toBeUndefined();
  });
});

describe("a page's `gallery`", () => {
  const galleryOf = async (metaTags: string, one: string, two: string): Promise<boolean | undefined> => {
    const code = `import { meta, story } from '@weasel-js/forge';
export default meta({ title: 'ui/Chip', tags: ${metaTags} });
export const One = story({ tags: ${one}, render: () => null });
export const Two = story({ tags: ${two}, render: () => null });
`;
    const mod = { default: meta({}), One: story({ render: () => null }), Two: story({ render: () => null }) };
    const bundle = await loadIndexBundle(indexId('ui/Chip'), {
      index: indexFile(code, '/Chip.stories.tsx', 'Chip'),
      importOf: async () => mod,
    });
    return indexEnvOf(bundle, inputs).gallery;
  };

  it('is what every story is tagged, not what the meta is', async () => {
    expect(await galleryOf(`['gallery']`, `[]`, `[]`)).toBe(true);
    expect(await galleryOf(`['gallery']`, `['!gallery']`, `[]`)).toBe(false);
    expect(await galleryOf(`[]`, `['gallery']`, `['gallery']`)).toBe(true);
    expect(await galleryOf(`[]`, `['gallery']`, `[]`)).toBe(false);
  });
});
