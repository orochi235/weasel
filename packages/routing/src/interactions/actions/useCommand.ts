import { useMemo } from 'react';
import type { IconSpec } from '@weasel-js/icons';
import type { Grade } from '@weasel-js/registry';
import { useLatest, useStableByContent } from '@weasel-js/react';
import { deepEqual, getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import type { ActionForm, ActionUnavailable } from './action';
import type { ImmediateInvoker } from './invoker';
import type { ActionSettingsState } from './actionSettings';
import type { BoundGesture } from './binding';
import type { ActionParamsOf, DescriptorParams, DescriptorSettingsParams } from './actionIds';
import { defineAction, type ActionMembersOf, type ActionOf, type ActionSettingsOf, type ActionVariantOf, type PreviewParamsOf, type SettingsPatch } from './defineAction';
import { useAction } from './ActionsProvider';

/** What a command offers besides its id, label and callback, its params typed `P`: its id's `ActionParamSchema`
 *  entry. It takes `variants`, one entry each in a bar, menu or palette with `run` receiving the chosen one's params, or
 *  `settings`, a form of the settings it changes, not both. A form's `read` gives the values now, and each change runs
 *  the command with the params the change makes; `read` and `params` are read each time they are asked. */
export type CommandOptions<P = Record<string, unknown>> =
  | VariantCommandOptions<P>
  | SettingsCommandOptions<P>;

/** {@link CommandOptions} offering `variants`, or neither form. `P` is what its callbacks read, `Write` what its
 *  variants and keys supply. */
export type VariantCommandOptions<P, Write = P> = CommandBaseOptions<Write, P> & Extract<ActionForm<ActionVariantOf<Write>>, { settings?: undefined }>;
/** {@link CommandOptions} offering a `settings` form, whose callbacks read a patch of `P`. `Write` is what its keys
 *  supply, and `Patch` what the form does. */
export type SettingsCommandOptions<P, Write = P, Patch = Write> = CommandBaseOptions<Write, SettingsPatch<P>> & {
  variants?: undefined;
  settings: CommandSettings<Patch>;
};

/** The {@link CommandOptions} but `variants` or `settings`. */
export interface CommandBaseOptions<P = Record<string, unknown>, Read = P> {
  /** True when the command can run, else why not: an `ActionDisabledReason`, or a sentence shown as it is.
   *  Read each time it is asked, with the params the run would get: a variant's, for one variant. */
  enabled?: (params?: Readonly<Partial<Read>>) => true | ActionUnavailable;
  /** Whether it reads as held down, for the variant `params` names. Read each time it is asked. */
  active?: (params?: Readonly<Partial<Read>>) => boolean;
  /** Show what running it with `params` would do, and change nothing; returns what takes that down. Read each
   *  time it is asked. See `Action.preview`. */
  preview?: (params?: Readonly<Partial<PreviewParamsOf<Read>>>) => (() => void) | void;
  /** Display text for its shortcut, in place of the one written out from `keys`. */
  shortcut?: string;
  /** What it does, in a sentence: a tooltip or a hint. */
  description?: string;
  /** How serious running it is; `'danger'` for one that destroys something. */
  grade?: Grade;
  /** The gestures that run it. The `{ spec, opts: { params } }` form gives one variant its own key. */
  keys?: BoundGesture<P> | readonly BoundGesture<P>[];
  /** Shown beside the label. */
  icon?: IconSpec;
  /** The registry group a bar drawing one group gathers it under. */
  group?: string;
  /** Words a palette finds it by and a tagged bar or menu gathers it under. */
  tags?: readonly string[];
}

/** A command's settings form: an `ActionSettings` whose `read` takes no deps, since a command has none. */
export interface CommandSettings<P = Record<string, unknown>> extends Omit<ActionSettingsOf<P>, 'read'> {
  read(): ActionSettingsState;
}

/**
 * Register `run` as an action under `id` on the nearest `<ActionsProvider>`
 * for the calling component's lifetime, so a menu, toolbar, palette or key
 * can run it. Callbacks and option functions may be new on every render: the
 * latest are read when used, and the action is replaced only when `id`,
 * `label`, `icon`, `group`, `keys`, `tags`, `variants`, `shortcut`,
 * `description`, `grade` or the settings' schema change by value, or one of
 * `enabled`, `active`, `preview` and `settings` comes or goes. A function in `keys` (thunked params, a target
 * predicate) is read as the latest render passed it, and a new one in its place replaces nothing.
 */
export function useCommand<const Id extends string>(
  id: Id,
  label: string,
  run: (params?: Readonly<Partial<ActionParamsOf<Id>>>) => void,
  options?: VariantCommandOptions<ActionParamsOf<Id>, DescriptorParams<Id>>,
): void;
export function useCommand<const Id extends string>(
  id: Id,
  label: string,
  run: (params?: Readonly<SettingsPatch<ActionParamsOf<Id>>>) => void,
  options: SettingsCommandOptions<ActionParamsOf<Id>, DescriptorParams<Id>, DescriptorSettingsParams<Id>>,
): void;
export function useCommand<const Id extends string>(
  id: Id,
  label: string,
  run: (params?: Readonly<Partial<ActionParamsOf<Id>> | SettingsPatch<ActionParamsOf<Id>>>) => void,
  options?: VariantCommandOptions<ActionParamsOf<Id>, DescriptorParams<Id>>
    | SettingsCommandOptions<ActionParamsOf<Id>, DescriptorParams<Id>, DescriptorSettingsParams<Id>>,
): void;
export function useCommand<const Id extends string>(
  id: Id,
  label: string,
  run: ((params?: Readonly<Partial<ActionParamsOf<Id>>>) => void)
    | ((params?: Readonly<SettingsPatch<ActionParamsOf<Id>>>) => void),
  options?: VariantCommandOptions<ActionParamsOf<Id>, DescriptorParams<Id>>
    | SettingsCommandOptions<ActionParamsOf<Id>, DescriptorParams<Id>, DescriptorSettingsParams<Id>>,
): void {
  const latest = useLatest({ run, options });
  const keys = useStableByContent(options?.keys, sameKeys);
  const tags = useStableByContent(options?.tags, deepEqual);
  const variants = useStableByContent(options?.variants, deepEqual);
  const schema = useStableByContent(options?.settings?.schema, deepEqual);
  const icon = useStableByContent(options?.icon, deepEqual);
  const hasEnabled = options?.enabled !== undefined;
  const hasActive = options?.active !== undefined;
  const hasPreview = options?.preview !== undefined;
  const hasSettingsParams = options?.settings?.params !== undefined;
  const { group, shortcut, description, grade } = options ?? {};
  const action = useMemo(() => {
    const read = () => latest.current.options;
    // The overloads tie the settings form to the callbacks that accept its patches.
    type Params = ActionParamsOf<Id>;
    type Read = Params | SettingsPatch<Params>;
    const a: Omit<ActionMembersOf<Id, Params, Read>, 'invoker'> & { invoker: ImmediateInvoker<Read> } = {
      id,
      label,
      invoker: { timing: 'immediate', run: (_deps, params) => latest.current.run(params as never) },
    };
    if (keys !== undefined) a.defaultBinding = bindingOf(live(keys, () => read()?.keys));
    if (tags !== undefined) a.tags = tags;
    if (hasEnabled) a.enabled = (_deps, _at, _carried, params) => read()?.enabled?.(params as never) ?? true;
    if (hasActive) a.active = (_deps, params) => read()?.active?.(params as never) ?? false;
    if (hasPreview) a.preview = (_deps, params) => read()?.preview?.(params as never);
    if (icon !== undefined) a.icon = icon;
    if (group !== undefined) a.group = group;
    if (shortcut !== undefined) a.shortcut = shortcut;
    if (description !== undefined) a.description = description;
    if (grade !== undefined) a.grade = grade;
    if (schema === undefined) return defineAction<Id>({ ...a, ...(variants !== undefined ? { variants } : {}) });
    const settings: ActionSettingsOf<DescriptorSettingsParams<Id>> = { schema, read: () => read()?.settings?.read() ?? { values: {} } };
    if (hasSettingsParams) settings.params = (path, value) => read()?.settings?.params?.(path, value) ?? null;
    return defineAction<Id>({ ...a, settings });
  }, [id, label, icon, group, shortcut, description, grade, keys, tags, variants, schema,
    hasEnabled, hasActive, hasPreview, hasSettingsParams, latest]);
  useAction(action);
}

function bindingOf<P>(keys: BoundGesture<P> | readonly BoundGesture<P>[]): ActionOf<string, P>['defaultBinding'] {
  if (isList(keys)) return [...keys];
  return 'spec' in keys ? [keys] : keys;
}

const isList = <P>(keys: BoundGesture<P> | readonly BoundGesture<P>[]): keys is readonly BoundGesture<P>[] =>
  Array.isArray(keys);

type Fn = (...args: unknown[]) => unknown;

/** `keys` equal by value, any two functions in the same place counting as equal when their own fields are: thunked
 *  params and target predicates are new on every render, and the registered binding calls the latest through
 *  {@link live}. */
function sameKeys(a: unknown, b: unknown, comparing = new Map<object, object>(), reverse = new Map<object, object>()): boolean {
  if (typeof a === 'function' && typeof b === 'function') return sameKeys({ ...a }, { ...b }, comparing, reverse);
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return Object.is(a, b);
  if (comparing.has(a)) return comparing.get(a) === b;
  if (reverse.has(b)) return false;
  comparing.set(a, b);
  reverse.set(b, a);
  try {
    if (Array.isArray(a) || Array.isArray(b)) {
      return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => sameKeys(v, b[i], comparing, reverse));
    }
    if (!isPlainObject(a) || !isPlainObject(b)) return Object.is(a, b);
    const names = Object.keys(a);
    return names.length === Object.keys(b).length
      && names.every((k) => Object.hasOwn(b, k) && sameKeys(getOwn(a, k), getOwn(b, k), comparing, reverse));
  } finally {
    comparing.delete(a);
    reverse.delete(b);
  }
}

/** `value` with each function in it replaced by one calling the function at the same place in `at()`, its own
 *  fields (a predicate's `readsAffordance`) kept. A value met again inside itself is its copy, so a cycle stays one;
 *  `open` holds only the values being copied, since a copy's functions read the one place it was copied for. */
function live<T>(value: T, at: () => unknown, open = new Map<object, unknown>()): T {
  if (typeof value === 'function') {
    const own = value as unknown as Fn;
    return Object.assign((...args: unknown[]) => {
      const now = at();
      return (typeof now === 'function' ? (now as Fn) : own)(...args);
    }, value) as T;
  }
  if (!Array.isArray(value) && !isPlainObject(value)) return value;
  if (open.has(value)) return open.get(value) as T;
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    open.set(value, out);
    value.forEach((v, i) => { out.push(live(v, () => (at() as unknown[] | undefined)?.[i], open)); });
    open.delete(value);
    return out as T;
  }
  const out: Record<string, unknown> = {};
  open.set(value, out);
  for (const [k, v] of Object.entries(value)) {
    setOwn(out, k, live(v, () => {
      const now = at();
      return now !== null && typeof now === 'object' ? getOwn(now as Record<string, unknown>, k) : undefined;
    }, open));
  }
  open.delete(value);
  return out as T;
}
