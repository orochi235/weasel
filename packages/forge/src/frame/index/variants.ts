import { type ConfigAsker, type ConfigSchema, type ConfigShape, isConfigBranch, isConfigNodeShown, resolveConfigSchema, schemaNodeAt } from '@weasel-js/labkit/config';
import { isPlainObject } from '@weasel-js/core';
import type { PrefEnum } from '@weasel-js/prefs-schema';
import { getOwn } from '@weasel-js/registry';

export interface VariantValue {
  value: unknown;
  label: string;
}

/** One control a story is shown varying along, with every other control at its default. */
export interface VariantRow {
  /** Dotted, as `setConfig` takes it. */
  path: string;
  label: string;
  values: VariantValue[];
}

/** What asking a story for its rows came to: its rows, or what its controls threw. */
export type StoryRows = { rows: VariantRow[] } | { error: unknown };

/** Above this many choices a row stops being something to scan. */
export const MAX_ENUM_OPTIONS = 8;
export const MAX_ROWS = 6;

/**
 * The boolean and enum controls of `schema` a story can be shown varying along, in schema order: skipped are
 * controls that draw their own row, controls hidden at the defaults, and enums with more than
 * `MAX_ENUM_OPTIONS` choices. At most `MAX_ROWS`. `asker` is who a control's own `showIf` is asked for.
 */
export function variantRows(schema: ConfigSchema<unknown>, asker?: ConfigAsker): VariantRow[] {
  const defaults = schema.defaults() as Record<string, unknown>;
  const { group, over } = resolveConfigSchema(schema);
  const rows: VariantRow[] = [];
  const walk = (shape: ConfigShape, at: string): void => {
    for (const [key, entry] of Object.entries(shape)) {
      if (rows.length >= MAX_ROWS) return;
      const path = at === '' ? key : `${at}.${key}`;
      if (!isConfigNodeShown(entry, defaults, group, over, path, asker)) continue;
      if (isConfigBranch(entry)) {
        walk(entry.children, path);
        continue;
      }
      // As the controls panel draws it: a kind, a name, or options the entry leaves out are settled by the config rules.
      const leaf = schemaNodeAt(group, path);
      if (!leaf || !('kind' in leaf) || leaf.hidden || entry.options.render) continue;
      const label = leaf.name;
      if (leaf.kind === 'boolean') {
        rows.push({ path, label, values: [false, true].map((value) => ({ value, label: String(value) })) });
      } else if (leaf.kind === 'enum') {
        const { options } = leaf as PrefEnum;
        if (options.length < 2 || options.length > MAX_ENUM_OPTIONS) continue;
        rows.push({ path, label, values: options.map((o) => ({ value: o.value, label: o.label })) });
      }
    }
  };
  walk(schema.nodes, '');
  return rows;
}

/** `over` merged into `base`: nested plain objects merge, anything else replaces. */
export function mergeConfig(base: unknown, over: unknown): unknown {
  return over === undefined ? base : mergeOverride(base, over);
}

function mergeOverride(base: unknown, over: unknown): unknown {
  if (!isPlainObject(base) || !isPlainObject(over)) return over;
  const keys = [...Object.keys(base), ...Object.keys(over).filter((key) => !Object.hasOwn(base, key))];
  // Built from entries, so a key named `__proto__` stays an own key rather than setting the prototype.
  return Object.fromEntries(
    keys.map((key) => [key, Object.hasOwn(over, key) ? mergeOverride(getOwn(base, key), getOwn(over, key)) : getOwn(base, key)]),
  );
}
