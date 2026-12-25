import { withUnsent } from './portSafe';

/** A choice control's options, as the strings an enum holds, with the values they stand for. */
export interface OptionChoice {
  labels: readonly string[];
  values: readonly unknown[];
  escape: string;
}

/** The `meta` key a choice's enum leaf carries its `OptionChoice` under, so a reader outside the story can decode it. */
export const CHOICE_META = 'forgeChoice';

/** The choice a leaf's `meta` carries, or undefined where it carries none that reads as one. */
export function choiceOfMeta(meta: Readonly<Record<string, unknown>> | undefined): OptionChoice | undefined {
  const choice = meta && Object.hasOwn(meta, CHOICE_META) ? (meta[CHOICE_META] as Partial<OptionChoice> | null) : undefined;
  if (!choice || typeof choice !== 'object') return undefined;
  const { labels, values, escape } = choice;
  if (!Array.isArray(labels) || !Array.isArray(values) || typeof escape !== 'string') return undefined;
  return { labels, values, escape };
}

/** The option a choice's config value stands for; any other value as it is. */
export function choiceValue(choice: OptionChoice | undefined, value: unknown): unknown {
  if (!choice || typeof value !== 'string') return value;
  if (value.startsWith(choice.escape)) return value.slice(choice.escape.length);
  const at = choice.labels.indexOf(value);
  return at === -1 ? value : choice.values[at];
}

/** The config value standing for an option of a choice; any other value as it is. */
export function choiceLabel(choice: OptionChoice | undefined, value: unknown): unknown {
  if (!choice) return value;
  const at = choice.values.findIndex((v) => Object.is(v, value));
  if (at !== -1) return choice.labels[at];
  return typeof value === 'string' && (choice.labels.includes(value) || value.startsWith(choice.escape))
    ? choice.escape + value
    : value;
}

export function restoreArg(
  held: unknown,
  choice: OptionChoice | undefined,
  original: unknown,
  base?: { value: unknown },
): unknown {
  const value = choiceValue(choice, held);
  if (choice && typeof held === 'string' && choice.labels.includes(held)) return value;
  return withUnsent(value, base ? base.value : original);
}
