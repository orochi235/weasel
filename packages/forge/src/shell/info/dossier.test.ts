import { f, type ConfigSchema } from '@weasel-js/labkit/config';
import type { Instrument } from '@weasel-js/labkit';
import { describe, expect, it } from 'vitest';
import type { IndexEntry } from '../../story/types';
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
});
