import { repairedConfig } from '../config/leaves';
import { fillConfigDefaults, ownAt } from '../config/path';
import type { CreateLabStoreOptions, InstrumentHooks } from './types';

/** How a stored trial is brought up to date with its instrument on the way in: its config, and its tool. */
export type ConfigHydration = Pick<
  CreateLabStoreOptions,
  'configDefaults' | 'configMigrations' | 'configSchemas' | 'autoPathMigrations'
> &
  Pick<InstrumentHooks, 'toolIds'>;

export interface StoredSettings {
  config: unknown;
  auto?: readonly string[] | undefined;
}

/** Bring a stored config and its Auto paths up to date together. */
export function hydratedSettings(
  hydration: ConfigHydration,
  instrumentName: string,
  settings: StoredSettings,
): StoredSettings {
  const moved = migratedSettings(hydration, instrumentName, settings);
  return { ...moved, config: filledConfig(hydration, instrumentName, moved.config) };
}

export function migratedSettings(
  hydration: ConfigHydration,
  instrumentName: string,
  { config, auto }: StoredSettings,
): StoredSettings {
  return {
    config: migratedConfig(hydration, instrumentName, config),
    ...(auto === undefined ? {} : { auto: movedAutoPaths(hydration, instrumentName, auto) }),
  };
}

export function movedAutoPaths(
  { autoPathMigrations }: ConfigHydration,
  instrumentName: string,
  paths: readonly string[],
): readonly string[] {
  const migrate = autoPathMigrations && ownAt(autoPathMigrations, instrumentName);
  if (!migrate) return paths;
  const moved = new Set<string>();
  for (const path of paths) {
    const next = migrate(path);
    if (next !== undefined) moved.add(next);
  }
  return [...moved];
}

export function migratedConfig(
  hydration: ConfigHydration,
  instrumentName: string,
  config: unknown,
): unknown {
  const migrations = hydration.configMigrations;
  const migrate = migrations && ownAt(migrations, instrumentName);
  return migrate ? migrate(config) : config;
}

/** `moved` with its gaps filled from its instrument's defaults, and each value its schema describes
 *  read as that leaf reads a stored value, so a value of the wrong kind or out of range reaches
 *  neither the panel nor the instrument. */
export function filledConfig(
  hydration: ConfigHydration,
  instrumentName: string,
  moved: unknown,
): unknown {
  const all = hydration.configDefaults;
  const defaults = all && ownAt(all, instrumentName);
  const schema = hydration.configSchemas && ownAt(hydration.configSchemas, instrumentName);
  const filled = defaults ? fillConfigDefaults(moved, defaults(), schema?.group) : moved;
  return schema ? repairedConfig(schema.group, filled) : filled;
}
