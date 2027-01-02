import { describe, expect, it } from 'vitest';
import { familyProblems, readPackages, tierProblems } from './package-tiers.mjs';

const graph = (entries: [string, string | undefined, string[]][]) =>
  new Map(entries.map(([name, tier, deps]) => [name, { dir: '', tier, deps }]));

describe('tierProblems', () => {
  const ok = graph([
    ['geom', 'base', []],
    ['history', 'base', ['geom']],
    ['core', 'core', ['history']],
    ['minimap', 'plugin', ['core']],
    ['theme', 'other', []],
  ]);

  it('accepts tiers the graph agrees with', () => {
    expect(tierProblems(ok)).toEqual([]);
  });

  it('holds base to exactly what core reaches, transitively', () => {
    const moved = graph([['geom', 'other', []], ['history', 'base', ['geom']], ['core', 'core', ['history']], ['loose', 'base', []]]);
    expect(tierProblems(moved)).toEqual([
      expect.stringMatching(/geom.*core depends on it/),
      expect.stringMatching(/loose.*no longer depends on it/),
    ]);
  });

  it('rejects a missing or unknown tier, a second core, and a plugin that reaches no extension point', () => {
    const bad = graph([
      ['geom', 'base', []], ['core', 'core', ['geom']], ['a', undefined, []], ['b', 'extra', []],
      ['c', 'core', []], ['d', 'plugin', ['geom']],
    ]);
    expect(tierProblems(bad)).toEqual([
      expect.stringMatching(/a\/package\.json has no "weasel\.tier"/),
      expect.stringMatching(/"weasel\.tier": "extra"/),
      expect.stringMatching(/only @weasel-js\/core is "core"/),
      expect.stringMatching(/d\/package\.json.*no canvas extension point/),
    ]);
  });

  it('accepts a plugin that reaches the renderer and not core', () => {
    const effects = graph([
      ['renderer', 'base', []], ['core', 'core', ['renderer']], ['fx', 'plugin', ['renderer']],
    ]);
    expect(tierProblems(effects)).toEqual([]);
  });

  it("passes on the repo's own manifests", () => {
    expect(tierProblems(readPackages())).toEqual([]);
  });
});

describe('familyProblems', () => {
  const packages = (entries: [string, string | undefined, string[]][]) =>
    new Map(entries.map(([name, family, deps]) => [name, { dir: '', family, tier: 'other', deps }]));
  const loose: [string, undefined, string[]][] = [['geom', undefined, []], ['store', undefined, ['geom']], ['core', undefined, ['geom']], ['ui', undefined, ['store']]];

  it('holds a package without core to every sibling it reaches, directly or not', () => {
    const graph = packages([...loose, ['a', 'fam', ['store']]]);
    expect(familyProblems(graph, { fam: { a: ['geom', 'store'] } })).toEqual([]);
    expect(familyProblems(graph, { fam: { a: ['store'] } })).toEqual([expect.stringMatching(/^a now brings along geom/)]);
    expect(familyProblems(graph, { fam: { a: ['geom', 'store', 'ui'] } })).toEqual([expect.stringMatching(/^a no longer brings along ui/)]);
  });

  it('holds a package that reaches core to what its manifest names', () => {
    const graph = packages([...loose, ['a', 'fam', ['core', 'ui']]]);
    expect(familyProblems(graph, { fam: { a: ['core', 'ui'] } })).toEqual([]);
    expect(familyProblems(graph, { fam: { a: ['core'] } })).toEqual([expect.stringMatching(/^a now brings along ui/)]);
  });

  it('wants an entry for each package in a family and none for one that is elsewhere', () => {
    const graph = packages([...loose, ['a', 'fam', []], ['b', 'new', []]]);
    expect(familyProblems(graph, { fam: { a: [], geom: [] } })).toEqual([
      expect.stringMatching(/^b is in packages\/new\/ and has no entry/),
      expect.stringMatching(/lists geom under fam/),
    ]);
  });

  it("passes on the repo's own packages, and finds their families", () => {
    const own = readPackages();
    expect(familyProblems(own)).toEqual([]);
    expect(own.get('prefs-kernel')?.family).toBe('prefs');
    expect(own.get('core')?.family).toBeUndefined();
  });
});
