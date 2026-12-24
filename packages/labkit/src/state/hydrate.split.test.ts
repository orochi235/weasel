import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { fillConfigDefaults } from '../config/path';
import {
  configDefaultsOf,
  configMigrationsOf,
  configSchemasOf,
  serializersOf,
} from '../instrument/serializers';
import type { Instrument } from '../instrument/types';
import { hydrateTrials } from './hydrate';
import type { InstrumentHooks, SerializedTrial } from './types';

const instrument = {
  name: 'Split',
  config: f.schema({
    mode: f.enum('dark', ['dark', 'light']),
    box: f.object({ width: f.number(10), height: f.number(5) }).per('mode'),
    gap: f.number(4).range(0, 20).per('mode'),
    tone: f.enum('warm', ['warm', 'cool']).per('mode'),
    plain: f.object({ $by: f.string('x'), $in: f.object({ a: f.number(1) }) }),
  }),
  initialState: () => ({}),
  render: () => null,
} as unknown as Instrument;

const hooks: InstrumentHooks = {
  serializers: serializersOf([instrument]),
  configDefaults: configDefaultsOf([instrument]),
  configMigrations: configMigrationsOf([instrument]),
  configSchemas: configSchemasOf([instrument]),
  answers: {},
};

const load = (config: Record<string, unknown>) => {
  const trial = {
    id: 't',
    instrumentName: 'Split',
    config,
    state: {},
    view: null,
  } as SerializedTrial;
  const [loaded] = hydrateTrials([trial], hooks.serializers, hooks);
  return loaded?.config as Record<string, unknown>;
};

describe('a stored split value, hydrated', () => {
  it('keeps a scoped object’s split whole, with nothing filled beside or inside it', () => {
    const box = { $by: 'mode', $in: { dark: { width: 30 }, light: { width: 12, height: 2 } } };
    expect(load({ box }).box).toEqual(box);
  });

  it('keeps a scoped number’s split, repairing each of its values', () => {
    const gap = { $by: 'mode', $in: { dark: 8, light: 99 } };
    expect(load({ gap }).gap).toEqual({ $by: 'mode', $in: { dark: 8, light: 20 } });
  });

  it('keeps a scoped enum’s split, reading an option no longer offered as the default', () => {
    const tone = { $by: 'mode', $in: { dark: 'cool', light: 'gone' }, $else: 'cool' };
    expect(load({ tone }).tone).toEqual({
      $by: 'mode',
      $in: { dark: 'cool', light: 'warm' },
      $else: 'cool',
    });
  });

  it('still fills an unscoped object whose own fields are $by and $in', () => {
    expect(load({ plain: { $by: 'y', $in: {} } }).plain).toEqual({ $by: 'y', $in: { a: 1 } });
  });

  it('with no schema, keeps a value of a split’s shape whole', () => {
    const box = { $by: 'mode', $in: { dark: { width: 30 } } };
    expect(fillConfigDefaults({ box }, { box: { width: 10, height: 5 } })).toEqual({ box });
  });
});
