import { afterEach, describe, expect, it, vi } from 'vitest';
import { documentOf, pageNodeOf, viewportWorldRect } from '@weasel-js/core';
import { plainScene } from './testing/plainScene';
import {
  _resetExportFormatsForTests, exportFormatRegistry, exportFormats, exportRegions, pickExportOptions, registerExportFormat,
} from './exportFormats';
import { exportPages } from './exportPages';
import { exportBackgroundOf, type ExportFormat, type ExportOptions, type ExportRegion, type ExportScene } from './exportTypes';
import { exportRegionsOf } from './captureExport';
import { PNG_EXPORT, type PngExportOptions } from './regionPng';
import { selectionRegion } from './selectionRegion';

const calls: { id: string; regions: readonly ExportRegion[]; opts: ExportOptions }[] = [];

function fake(id: string, multiRegion: boolean): ExportFormat {
  return {
    id, label: id.toUpperCase(), mimeType: `test/${id}`, extension: id, multiRegion,
    export: async (scene, regions, opts) => {
      calls.push({ id, regions: exportRegionsOf(regions, documentOf(scene)), opts });
      return new Blob([id], { type: `test/${id}` });
    },
  };
}

afterEach(() => {
  _resetExportFormatsForTests();
  calls.length = 0;
});

describe('the export registry', () => {
  it('holds png from first use, before anything is registered', () => {
    expect(exportFormats().map((f) => f.id)).toEqual(['png']);
    expect(exportFormatRegistry.get('png')).toMatchObject({ mimeType: 'image/png', extension: 'png', multiRegion: false });
  });

  it('lists formats in registration order, png first, and drops each on its disposer', () => {
    const dropOne = registerExportFormat(fake('one', false));
    const dropTwo = registerExportFormat(fake('two', true));
    expect(exportFormats().map((f) => f.id)).toEqual(['png', 'one', 'two']);
    dropOne();
    expect(exportFormats().map((f) => f.id)).toEqual(['png', 'two']);
    dropTwo();
    dropTwo();
    expect(exportFormats().map((f) => f.id)).toEqual(['png']);
  });

  it('answers the same list until the registry changes, and tells subscribers when it does', () => {
    const heard = vi.fn();
    const unsubscribe = exportFormatRegistry.subscribe(heard);
    const before = exportFormats();
    expect(exportFormats()).toBe(before);
    const drop = registerExportFormat(fake('one', false));
    expect(heard).toHaveBeenCalledTimes(1);
    expect(exportFormats()).not.toBe(before);
    drop();
    unsubscribe();
  });

  it('lets a registration override an id and uncovers the one it displaced on dispose', () => {
    const mine = { ...fake('png', false), label: 'My PNG' };
    const drop = registerExportFormat(mine);
    expect(exportFormatRegistry.get('png')).toBe(mine);
    expect(exportFormatRegistry.entries()[0]!.shadowed).toHaveLength(1);
    drop();
    expect(exportFormatRegistry.get('png')?.label).toBe('PNG Image');
  });
});

describe('exportRegions', () => {
  it('hands the format the scene, the regions and the options', async () => {
    registerExportFormat(fake('many', true));
    const { scene, pages } = plainScene();
    const regions = [pages[0]!, { x: -10, y: -10, width: 500, height: 130, name: 'Everything' }];
    const blob = await exportRegions(scene, regions, 'many', { background: '#fff', extra: 3 });
    expect(blob.type).toBe('test/many');
    // Each region as its declared fields: a page's id and index are not part of a region.
    const declared = [{ x: 0, y: 0, width: 200, height: 100 }, regions[1]];
    expect(calls).toEqual([{ id: 'many', regions: declared, opts: { background: '#fff', extra: 3 } }]);
  });

  it('exports the region a view shows, which is no page', async () => {
    registerExportFormat(fake('one', false));
    const { scene } = plainScene();
    const region = viewportWorldRect({ x: 50, y: 10, scale: { x: 2, y: 2 } }, { width: 300, height: 100 });
    await exportRegions(scene, [region], 'one');
    expect(calls[0]!.regions).toEqual([{ x: 50, y: 10, width: 150, height: 50 }]);
  });

  it('refuses an id nothing registered, naming the ones that are', async () => {
    const { scene, pages } = plainScene();
    await expect(exportRegions(scene, pages, 'tiff')).rejects.toThrow(/no export format "tiff".*png/);
  });

  it('refuses several regions for a single-region format', async () => {
    registerExportFormat(fake('one', false));
    const { scene, pages } = plainScene();
    await expect(exportRegions(scene, pages, 'one')).rejects.toThrow(/one region to a file.*handed 2/);
    expect(calls).toEqual([]);
  });

  it('refuses no regions at all', async () => {
    registerExportFormat(fake('many', true));
    const { scene } = plainScene();
    await expect(exportRegions(scene, [], 'many')).rejects.toThrow(/no regions/);
  });

  it('counts regions read from the document each time the format reads them', async () => {
    registerExportFormat(fake('one', false));
    const { scene, pages } = plainScene();
    await exportRegions(scene, () => [pages[0]!], 'one');
    expect(calls).toHaveLength(1);
    await expect(exportRegions(scene, () => pages, 'one')).rejects.toThrow(/one region to a file.*handed 2/);
  });
});

describe('format options', () => {
  type Opts = ExportOptions & { level?: number };
  const declaring = (): ExportFormat<Opts> => ({ ...(fake('one', false) as ExportFormat<Opts>), options: ['level'] });

  it('warns once about a key the chosen format neither shares nor declares', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerExportFormat(declaring());
    const { scene, pages } = plainScene();
    await exportRegions(scene, [pages[0]!], 'one', { background: '#fff', level: 2 });
    expect(warn).not.toHaveBeenCalled();
    await exportRegions(scene, [pages[0]!], 'one', { levle: 2 });
    await exportRegions(scene, [pages[0]!], 'one', { levle: 2 });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/"one" format does not read the option "levle"/);
    warn.mockRestore();
  });

  it('warns again for a key once a format with the same id is registered over the one that warned', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerExportFormat(declaring());
    const { scene, pages } = plainScene();
    await exportRegions(scene, [pages[0]!], 'one', { levle: 2 });
    registerExportFormat({ ...declaring(), options: [] });
    await exportRegions(scene, [pages[0]!], 'one', { levle: 2 });
    expect(warn.mock.calls.filter(([m]) => /does not read the option "levle"/.test(String(m)))).toHaveLength(2);
    warn.mockRestore();
  });

  it('says nothing of an unread key whose value is undefined, as picking leaves it out', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerExportFormat(declaring());
    const { scene, pages } = plainScene();
    await exportRegions(scene, [pages[0]!], 'one', { unsetScale: undefined });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('checks nothing for a format that declares no options', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerExportFormat(fake('one', false));
    const { scene, pages } = plainScene();
    await exportRegions(scene, [pages[0]!], 'one', { anything: 1 });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('picks the shared and declared options a format reads, leaving out the undefined', () => {
    const picked = pickExportOptions(declaring(), { strict: true, background: undefined, level: 3, other: 1 } as Opts);
    expect(picked).toEqual({ strict: true, level: 3 });
  });
});

describe('exportPages', () => {
  it('exports each page as a region named for it', async () => {
    registerExportFormat(fake('many', true));
    const { scene, pages } = plainScene();
    await exportPages(scene, pages, 'many');
    expect(calls[0]!.regions).toEqual([
      { x: 0, y: 0, width: 200, height: 100, name: 'Page 1' },
      { x: 240, y: 0, width: 200, height: 100, name: 'Page 2' },
    ]);
  });

  it('places each page as the document holds it when read, and fails for one it no longer holds', async () => {
    registerExportFormat(fake('many', true));
    const { scene, pages } = plainScene();
    const stale = pages.map((p) => ({ ...p, x: p.x + 1000 }));
    await exportPages(scene, stale, 'many');
    expect(calls[0]!.regions.map((r) => r.x)).toEqual([0, 240]);
    await expect(exportPages(scene, [{ ...pages[0]!, id: 'gone' }], 'many')).rejects.toThrow(/no page "gone"/);
  });
});

describe('a format whose export throws before it returns', () => {
  it('rejects rather than throwing out of exportRegions and exportPages', async () => {
    registerExportFormat({ ...fake('bad', true), export: () => { throw new Error('bad options'); } });
    const { scene, pages } = plainScene();
    let threw = false;
    let got: [Promise<Blob>, Promise<Blob>, Promise<Blob>] | null = null;
    try {
      got = [
        exportRegions(scene, [{ x: 0, y: 0, width: 1, height: 1 }], 'bad'),
        exportRegions(scene, () => [{ x: 0, y: 0, width: 1, height: 1 }], 'bad'),
        exportPages(scene, pages, 'bad'),
      ];
    } catch {
      threw = true;
    }
    expect(threw).toBe(false);
    for (const p of got!) await expect(p).rejects.toThrow('bad options');
  });
});

describe('the registry\'s background option', () => {
  it('takes a function of the document drawn and hands it to the format', async () => {
    registerExportFormat(fake('two', true));
    const { scene, pages } = plainScene();
    const background = (doc: ExportScene) => (doc.nodes.size > 0 ? '#ffffff' : null);
    await exportPages(scene, pages, 'two', { background });
    expect(exportBackgroundOf(calls[0]!.opts.background, scene)).toBe('#ffffff');
  });
});

describe('selectionRegion', () => {
  it('boxes what the ids draw, in world space, leaving the page structure out', () => {
    const { scene, pages } = plainScene();
    const pageNode = pageNodeOf(scene, pages[0]!.id)!;
    expect(scene.get(pageNode)).toBeDefined();
    // The red rect spans (20, 20) to (80, 60) on page 1, the blue path (300, 30) to (340, 60) on page 2.
    expect(selectionRegion(scene, ['r', 'p', pageNode], 'Picked')).toEqual({ x: 20, y: 20, width: 320, height: 40, name: 'Picked' });
    expect(selectionRegion(scene, [])).toBeNull();
  });

  it('exports through any format as a region that is not a page', async () => {
    registerExportFormat(fake('one', false));
    const { scene } = plainScene();
    await exportRegions(scene, [selectionRegion(scene, ['e'])!], 'one');
    expect(calls[0]!.regions).toEqual([{ x: 100, y: 30, width: 40, height: 30 }]);
  });
});

describe('registerExportFormat', () => {
  it('compiles only for a format whose own options are all optional, as exportRegions hands them', () => {
    // Never called: the types are what is checked (`npm run typecheck`).
    const typed = (): void => {
      type Required = ExportOptions & { dpi: number };
      // @ts-expect-error exportRegions may call it with `{}`, which has no `dpi`.
      registerExportFormat(fake('one', false) as ExportFormat<Required>);
      registerExportFormat(fake('one', false) as ExportFormat<ExportOptions & { dpi?: number }>);
      registerExportFormat(PNG_EXPORT);
    };
    expect(typeof typed).toBe('function');
    const drop = registerExportFormat(PNG_EXPORT);
    expect(exportFormatRegistry.get('png')).toBe(PNG_EXPORT);
    drop();
  });
});

describe('exportRegions and exportPages options', () => {
  it('take a value typed as a format\'s own options interface, and refuse a shared option of the wrong type', () => {
    // Never called: the types are what is checked (`npm run typecheck`).
    const typed = (scene: ExportScene, pages: Parameters<typeof exportPages>[1]): void => {
      const png: PngExportOptions = { scale: 2 };
      const shared: ExportOptions = { strict: true };
      void exportRegions(scene, [pages[0]!], 'png', png);
      void exportRegions(scene, [pages[0]!], 'png', shared);
      void exportRegions(scene, [pages[0]!], 'png', { scale: 2 });
      void exportRegions(scene, [pages[0]!], 'png', {});
      void exportRegions(scene, [pages[0]!], 'png');
      // @ts-expect-error `strict` is a boolean.
      void exportRegions(scene, [pages[0]!], 'png', { strict: 'x' });
      void exportPages(scene, pages, 'png', png);
      void exportPages(scene, pages, 'png', shared);
      void exportPages(scene, pages, 'png', { scale: 2 });
      void exportPages(scene, pages, 'png', {});
      void exportPages(scene, pages, 'png');
      // @ts-expect-error `strict` is a boolean.
      void exportPages(scene, pages, 'png', { strict: 'x' });
    };
    expect(typeof typed).toBe('function');
  });

  it('hand a format the options interface value it was given', async () => {
    const { scene, pages } = plainScene();
    registerExportFormat(fake('one', false));
    const opts: ExportOptions & { level?: number } = { level: 2 };
    await exportRegions(scene, [pages[0]!], 'one', opts);
    expect(calls[0]!.opts).toBe(opts);
  });
});
