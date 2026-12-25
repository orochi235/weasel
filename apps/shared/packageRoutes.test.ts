import { describe, expect, it } from 'vitest';
import { packageRoute, parsePackageRoute, splitReferencePath, symbolRoute } from './packageRoutes';

describe('parsePackageRoute', () => {
  it('reads a bare package as its overview', () => {
    expect(parsePackageRoute('pkg/geom')).toEqual({ package: 'geom', tab: 'overview', rest: '' });
  });

  it('keeps everything after the tab, slashes included', () => {
    expect(parsePackageRoute('pkg/geom/reference/booleans/unionPaths')).toEqual({
      package: 'geom',
      tab: 'reference',
      rest: 'booleans/unionPaths',
    });
  });

  it('reads a trailing slash as the address without it', () => {
    expect(parsePackageRoute('pkg/geom/')).toEqual({ package: 'geom', tab: 'overview', rest: '' });
    expect(parsePackageRoute('pkg/geom/reference/')).toEqual({ package: 'geom', tab: 'reference', rest: '' });
    expect(parsePackageRoute('pkg/geom/guides/paths/')).toEqual({ package: 'geom', tab: 'guides', rest: 'paths' });
  });

  it('answers null for paths under tabs without children', () => {
    expect(parsePackageRoute('pkg/geom/overview/x')).toBeNull();
    expect(parsePackageRoute('pkg/geom/demos/x')).toBeNull();

  });

  it('answers null for a demo id, the index, and a tab that does not exist', () => {
    expect(parsePackageRoute('gestures')).toBeNull();
    expect(parsePackageRoute('pkg')).toBeNull();
    expect(parsePackageRoute('pkg/geom/changelog')).toBeNull();
  });
});

describe('packageRoute', () => {
  it('round-trips through the parser', () => {
    for (const id of ['pkg/geom', 'pkg/geom/guides/paths', 'pkg/geom/reference', 'pkg/text-dom/demos']) {
      const route = parsePackageRoute(id)!;
      expect(packageRoute(route.package, route.tab, route.rest)).toBe(id);
    }
  });
});

describe('the encoding of a path', () => {
  it('round-trips a slug or an export name the browser would escape', () => {
    for (const rest of ['Getting started', 'Über', '100% done', '$el', 'booleans/$union']) {
      for (const tab of ['guides', 'reference'] as const) {
        const id = packageRoute('geom', tab, rest);
        expect(parsePackageRoute(id)).toEqual({ package: 'geom', tab, rest });
      }
    }
  });

  it('reads the hash as the browser serializes it', () => {
    expect(parsePackageRoute('pkg/geom/guides/Getting%20started')?.rest).toBe('Getting started');
    expect(parsePackageRoute('pkg/geom/guides/%C3%9Cber')?.rest).toBe('Über');
  });

  it('keeps reading an unencoded hand-written link, and a malformed escape as written', () => {
    expect(parsePackageRoute('pkg/geom/reference/Box')?.rest).toBe('Box');
    expect(parsePackageRoute('pkg/geom/reference/$el')?.rest).toBe('$el');
    expect(parsePackageRoute('pkg/geom/guides/%E0')?.rest).toBe('%E0');
  });

  it('keeps the slash between a module and its export', () => {
    expect(symbolRoute('ui', 'components/Badge', '$x')).toBe('pkg/ui/reference/components/Badge/%24x');
  });
});

describe('symbolRoute', () => {
  it('puts a subpath export under its module and a root export under the package', () => {
    expect(symbolRoute('geom', '', 'Box')).toBe('pkg/geom/reference/Box');
    expect(symbolRoute('geom', 'booleans', 'unionPaths')).toBe('pkg/geom/reference/booleans/unionPaths');
  });
});

describe('splitReferencePath', () => {
  const modules = ['', 'booleans', 'testing/renderSettled'];

  it('reads a module name as that module', () => {
    expect(splitReferencePath('', modules)).toEqual({ module: '', symbol: null });
    expect(splitReferencePath('booleans', modules)).toEqual({ module: 'booleans', symbol: null });
    expect(splitReferencePath('testing/renderSettled', modules)).toEqual({ module: 'testing/renderSettled', symbol: null });
  });

  it('reads the last segment of anything else as the export', () => {
    expect(splitReferencePath('Box', modules)).toEqual({ module: '', symbol: 'Box' });
    expect(splitReferencePath('testing/renderSettled/renderSettled', modules)).toEqual({
      module: 'testing/renderSettled',
      symbol: 'renderSettled',
    });
  });
});
