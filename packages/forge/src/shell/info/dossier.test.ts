import { f, type ConfigSchema, isRowVisible, resolveAutoConfig, resolveConfigSchema } from '@weasel-js/labkit/config';
import type { Instrument } from '@weasel-js/labkit';
import { describe, expect, it } from 'vitest';
import type { IndexEntry } from '../../story/types';
import { argsToSchema } from '../../csf/argsToSchema';
import { describeSchema, schemaFromDescription } from '../../protocol/schema';
import { storyDossier } from './dossier';

const ENTRY: IndexEntry = {
  id: 'ui-slider--basic',
  title: 'ui/Slider',
  name: 'Basic',
  exportName: 'Basic',
  file: '/repo/packages/ui/src/Slider.stories.tsx',
};

/** An instrument carrying `nodes`, which is all the dossier reads of one. */
function instrumentWith(nodes: ConfigSchema<unknown>['nodes']): Instrument<unknown, unknown> {
  return {
    name: ENTRY.id,
    config: { nodes, defaults: () => ({}) },
    initialState: () => null,
    render: () => null,
  };
}

describe('storyDossier', () => {
  it('carries identity straight off the index entry', () => {
    const dossier = storyDossier({
      entry: { ...ENTRY, componentName: 'Slider', description: 'The plain one.' },
    });
    expect(dossier).toMatchObject({
      id: 'ui-slider--basic',
      title: 'ui/Slider',
      exportName: 'Basic',
      file: ENTRY.file,
      componentName: 'Slider',
      description: 'The plain one.',
    });
  });

  it('says args are pending for a story whose frame has reported no schema', () => {
    const dossier = storyDossier({ entry: ENTRY });
    expect(dossier.args).toEqual([]);
    expect(dossier.argsPending).toBe(true);
  });

  it('pairs each leaf with the trial value, falling back to the default', () => {
    const nodes = {
      size: f.number(4).describe('How big.'),
      label: f.string('Go'),
    };
    const dossier = storyDossier({
      entry: ENTRY,
      instrument: instrumentWith(nodes),
      config: { size: 9 },
    });
    expect(dossier.argsPending).toBe(false);
    expect(dossier.args).toEqual([
      { path: 'size', label: 'size', kind: 'number', default: 4, value: 9, description: 'How big.' },
      { path: 'label', label: 'label', kind: 'string', default: 'Go', value: 'Go' },
    ]);
  });

  it('flattens a group into dotted paths and drops every key forge owns', () => {
    const nodes = {
      grid: f.group({ size: f.number(8) }),
      $globals: f.group({ mode: f.string('dark') }),
      $playhead: f.number(0),
    };
    const dossier = storyDossier({
      entry: ENTRY,
      instrument: instrumentWith(nodes),
      config: { grid: { size: 12 } },
    });
    expect(dossier.args.map((a) => a.path)).toEqual(['grid.size']);
    expect(dossier.args[0].value).toBe(12);
  });

  it('skips a hidden leaf', () => {
    const dossier = storyDossier({
      entry: ENTRY,
      instrument: instrumentWith({ seed: f.number(1).hidden(), size: f.number(2) }),
      config: {},
    });
    expect(dossier.args.map((a) => a.path)).toEqual(['size']);
  });

  it('shows a cleared arg as cleared, its default still beside it', () => {
    const dossier = storyDossier({
      entry: ENTRY,
      instrument: instrumentWith({ size: f.number(4).clearable() }),
      config: { size: undefined },
    });
    expect(dossier.args[0]).toMatchObject({ default: 4, value: undefined });
  });

  it('skips an arg its showIf hides at the trial config, and every arg under a group hidden so', () => {
    const nodes = {
      look: f.string('rack'),
      router: f.string('a').showIf((config) => config.look !== 'rack'),
      wiring: f.group({ bus: f.number(1) }).showIf((config) => config.look !== 'rack'),
      size: f.number(2),
    };
    const at = (look: string) =>
      storyDossier({ entry: ENTRY, instrument: instrumentWith(nodes), config: { look } }).args.map((a) => a.path);
    expect(at('rack')).toEqual(['look', 'size']);
    expect(at('desk')).toEqual(['look', 'router', 'wiring.bus', 'size']);
  });

  it('shows an unpinned arg as the story receives it, resolved from the rest of the config', () => {
    const nodes = {
      mode: f.string('wide'),
      gap: f.number(8).auto((config) => (config.mode === 'tight' ? 2 : 16)),
    };
    const dossier = storyDossier({
      entry: ENTRY,
      instrument: instrumentWith(nodes),
      config: { mode: 'tight', gap: 16 },
      auto: ['gap'],
    });
    expect(dossier.args[1]).toMatchObject({ path: 'gap', default: 8, value: 2 });
  });

  it('shows an arg whose showIf holds against an unpinned value as resolved, though the stored value fails it', () => {
    const nodes = {
      layout: f.string('compact').auto(() => 'wide'),
      columns: f.number(3).showIf((config) => config.layout === 'wide'),
    };
    const dossier = storyDossier({
      entry: ENTRY,
      instrument: instrumentWith(nodes),
      config: { layout: 'compact', columns: 3 },
      auto: ['layout'],
    });
    expect(dossier.args.map((a) => [a.path, a.value])).toEqual([
      ['layout', 'wide'],
      ['columns', 3],
    ]);
  });

  it('leaves out an alias whose target its showIf hides', () => {
    const nodes = {
      look: f.string('rack'),
      router: f.string('a').showIf((config) => config.look !== 'rack'),
      shortcut: f.alias('router'),
    };
    const at = (look: string) =>
      storyDossier({ entry: ENTRY, instrument: instrumentWith(nodes), config: { look } }).args.map((a) => a.path);
    expect(at('rack')).toEqual(['look']);
    expect(at('desk')).toEqual(['look', 'router', 'shortcut']);
  });

  it('prints the kind labkit infers for an arg declared with f.value', () => {
    const dossier = storyDossier({ entry: ENTRY, instrument: instrumentWith({ count: f.value(3) }), config: {} });
    expect(dossier.args[0]).toMatchObject({ path: 'count', kind: 'number', default: 3 });
  });

  it('prints an unpinned arg with nothing to resolve it as undefined, as the story receives it', () => {
    const nodes = { scale: f.number(1).auto(), size: f.number(2) };
    const dossier = storyDossier({ entry: ENTRY, instrument: instrumentWith(nodes), config: { scale: 1 }, auto: ['scale', 'size'] });
    // `size` never opted into auto, so its stale mark leaves it pinned at what the config holds, or its default.
    expect(dossier.args.map((a) => [a.path, a.value, a.default])).toEqual([
      ['scale', undefined, 1],
      ['size', 2, 2],
    ]);
  });

  it('lists exactly the leaves the trial\'s controls draw', () => {
    const nodes = {
      layout: f.string('compact').auto(() => 'wide'),
      look: f.string('rack'),
      columns: f.number(3).showIf((config) => config.layout === 'wide'),
      router: f.string('a').showIf((config) => config.look !== 'rack'),
      shortcut: f.alias('router'),
      wiring: f.group({ bus: f.number(1), spare: f.number(0).hidden() }).showIf((config) => config.look === 'rack'),
      seed: f.number(1).hidden(),
      count: f.value(3),
    };
    const schema: ConfigSchema<unknown> = { nodes, defaults: () => ({}) };
    for (const [config, auto] of [
      [{ layout: 'compact', look: 'rack' }, ['layout']],
      [{ layout: 'compact', look: 'desk' }, []],
      [{ layout: 'wide', look: 'desk' }, ['layout']],
    ] as const) {
      const resolved = resolveConfigSchema(schema, [], schema.over);
      const values = resolveAutoConfig(resolved, config, new Set<string>(auto)) as Record<string, unknown>;
      const drawn = ['layout', 'look', 'columns', 'router', 'shortcut', 'wiring.bus', 'wiring.spare', 'seed', 'count'].filter(
        (path) => isRowVisible(resolved, path, values, false, resolved.over),
      );
      const listed = storyDossier({ entry: ENTRY, instrument: instrumentWith(nodes), config, auto }).args.map((a) => a.path);
      expect(listed).toEqual(drawn);
    }
  });

  describe('a CSF choice arg', () => {
    const argTypes = {
      size: { control: 'select', options: [1, 2] },
      at: { control: 'select', options: ['auto', null] },
      word: { control: 'select', options: ['a', 'b'] },
    };
    const args = { size: 2, at: null, word: 'a' };
    const stored = { size: '1', at: 'null', word: '~c' };
    const story = argsToSchema(args, argTypes);
    const framed = schemaFromDescription(structuredClone(describeSchema(story)), { hidden: () => false, errors: () => [] });

    for (const [where, schema] of [['in document', story], ['through a frame', framed]] as const) {
      it(`prints the values the story receives, not the labels it is stored as, ${where}`, () => {
        const dossier = storyDossier({
          entry: ENTRY,
          instrument: { name: ENTRY.id, config: schema, initialState: () => null, render: () => null },
          config: stored,
        });
        const row = (path: string) => dossier.args.find((a) => a.path === path)!;
        expect([row('size').value, row('size').default]).toEqual([1, 2]);
        expect([row('at').value, row('at').default]).toEqual([null, null]);
        // A string no option names is stored escaped.
        expect([row('word').value, row('word').default]).toEqual(['c', 'a']);
      });
    }
  });
});
