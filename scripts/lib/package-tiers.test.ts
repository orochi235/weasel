import { describe, expect, it } from 'vitest';
import { BRINGS, readPackages, tierProblems } from './package-tiers.mjs';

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

  it('holds the preferences engine to the siblings it names, reached directly or not', () => {
    const named = BRINGS['prefs-schema']!;
    const withSchema = (extra: [string, string, string[]][], deps: string[]) => tierProblems(graph([
      ...named.map((n): [string, string, string[]] => [n, 'base', []]), ...extra,
      ['prefs-schema', 'base', deps], ['core', 'core', ['prefs-schema', ...extra.map(([n]) => n)]],
    ]));
    expect(withSchema([], named)).toEqual([]);
    expect(withSchema([['mid', 'base', ['deep']], ['deep', 'base', []]], [...named, 'mid'])).toEqual([
      expect.stringMatching(/prefs-schema.*now brings along deep/),
      expect.stringMatching(/prefs-schema.*now brings along mid/),
    ]);
    expect(withSchema([['paint', 'base', []]], named.filter((n) => n !== 'paint'))).toEqual([
      expect.stringMatching(/prefs-schema.*no longer brings along paint/),
    ]);
  });

  it("passes on the repo's own manifests", () => {
    expect(tierProblems(readPackages())).toEqual([]);
  });
});
