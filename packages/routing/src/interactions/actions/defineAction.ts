/**
 * `defineAction`: the authoring path that reads an action's params from `ActionParamSchema` by its id, so its
 * invoker, gates, variants and bindings are typed without a cast.
 */
import type { CarriedItem, GestureSpec, IngestItem } from '@weasel-js/gestures';
import type { CursorSpec } from '@weasel-js/cursor';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import type { Action, ActionDispatch, ActionLabeling, ActionUnavailable, ActionVariant, Carried } from './action';
import type { ActionSettings } from './actionSettings';
import type { ActionParamsOf, DescriptorParams, DescriptorSettingsParams, KnownActionId } from './actionIds';
import type { BoundGesture } from './binding';
import type { ActionDeps, Invoker } from './invoker';

/** An {@link ActionVariant} whose params are `P`'s. */
export interface ActionVariantOf<P> extends Omit<ActionVariant, 'params'> {
  params: Readonly<P>;
}

/** A settings edit can omit siblings within a plain parameter group. Arrays and other values stay whole. */
export type SettingsPatch<P> = {
  [K in keyof P]?: SettingsPatchValue<P[K]>;
};

/** One field of a {@link SettingsPatch}: a patch of a plain parameter group, and any other value whole. */
export type SettingsPatchValue<T> = T extends readonly unknown[] ? T : T extends Record<string, unknown> ? SettingsPatch<T> : T;

/** {@link ActionSettings} whose `params` makes a patch of `P`. */
export interface ActionSettingsOf<P> extends Omit<ActionSettings, 'params'> {
  params?(path: string, value: unknown): SettingsPatch<P> | null;
}

/** `P` as `Action.preview` reads it: a drag still in flight previews with `items` it has not read. */
export type PreviewParamsOf<P> = {
  [K in keyof P]: K extends 'items'
    ? P[K] extends readonly IngestItem[] | undefined ? readonly CarriedItem[] | Extract<P[K], undefined> : P[K]
    : P[K];
};

/** An {@link ActionOf} offering `variants`, or neither form. */
export type VariantActionOf<Id extends string, P> = ActionMembersOf<Id, P> & {
  variants?: readonly ActionVariantOf<DescriptorParams<Id, P>>[];
  settings?: undefined;
};

/** An {@link ActionOf} offering a `settings` form: what reads its params may be handed a {@link SettingsPatch}. */
export type SettingsActionOf<Id extends string, P> = ActionMembersOf<Id, P, SettingsPatch<P>> & {
  variants?: undefined;
  settings: ActionSettingsOf<DescriptorSettingsParams<Id, P>>;
};

/**
 * An action descriptor for the id `Id`, every member that reads params reading `P`: its
 * `ActionParamSchema` entry, or an open record for an id the schema does not name. Each param may be absent where
 * the action reads them, since a palette passes none and a tuning lays only some.
 */
export type ActionOf<Id extends string, P = ActionParamsOf<Id>> =
  VariantActionOf<Id, P> | SettingsActionOf<Id, P>;

/** The members of an {@link ActionOf} but its `variants` or `settings`. */
export interface ActionMembersOf<Id extends string, P = ActionParamsOf<Id>, Read = P> extends Omit<
  ActionDispatch & ActionLabeling,
  'id' | 'invoker' | 'enabled' | 'active' | 'preview' | 'cursor' | 'defaultBinding' | 'params'
> {
  id: Id;
  invoker?: Invoker<Read>;
  enabled?: (
    deps?: ActionDeps,
    at?: { x: number; y: number },
    carried?: Carried,
    params?: Readonly<Partial<Read>>,
    viewId?: string | null,
    pressId?: number,
  ) => true | ActionUnavailable;
  active?: (deps?: ActionDeps, params?: Readonly<Partial<Read>>) => boolean;
  preview?: (deps: ActionDeps, params?: Partial<PreviewParamsOf<Read>>) => (() => void) | void;
  cursor?: CursorSpec | ((params: Partial<Read> | undefined) => CursorSpec | undefined);
  defaultBinding?: GestureSpec | BoundGesture<DescriptorParams<Id, P>>[];
  params?: PrefGroup | ((params: Readonly<Partial<Read>>) => PrefGroup | null);
}

/**
 * The arguments {@link defineAction} takes after its action when its params are stated as `P`: none when `P` is the
 * `ActionParamSchema` entry for `Id`, or when no entry names `Id`, and otherwise one no caller can pass.
 */
export type StatedParamsMatch<Id extends string, P, Known extends KnownActionId = Extract<Id, KnownActionId>> =
  [Known] extends [never] ? [] :
  [P, ActionParamsOf<Known>] extends [ActionParamsOf<Known>, P] ? [] :
  [statedParamsMustMatchTheActionParamSchemaEntry: never];

/**
 * `action` as an {@link Action}, its members typed by the params `ActionParamSchema` gives its id:
 *
 * ```ts
 * declare module '@weasel-js/routing' {
 *   interface ActionParamSchema { 'review.stamp': { size: number } }
 * }
 * const stamp = defineAction({
 *   id: 'review.stamp',
 *   label: 'Stamp',
 *   invoker: { timing: 'immediate', run: (deps, params) => stampAt(deps, params?.size ?? 1) },
 * });
 * ```
 *
 * An action whose id is chosen at runtime, which no schema entry can name, states its params as `P`:
 * `defineAction<string, RulerParams>({ id, … })`.
 */
export function defineAction<const Id extends string>(
  action: SettingsActionOf<Id, ActionParamsOf<Id>>,
): Action & { id: NoInfer<Id> };
export function defineAction<const Id extends string>(
  action: VariantActionOf<Id, ActionParamsOf<Id>>,
): Action & { id: NoInfer<Id> };
export function defineAction<const Id extends string, P = ActionParamsOf<Id>>(
  action: SettingsActionOf<Id, NoInfer<P>>,
  ...match: StatedParamsMatch<NoInfer<Id>, NoInfer<P>>
): Action & { id: NoInfer<Id> };
export function defineAction<const Id extends string, P = ActionParamsOf<Id>>(
  action: VariantActionOf<Id, NoInfer<P>>,
  ...match: StatedParamsMatch<NoInfer<Id>, NoInfer<P>>
): Action & { id: NoInfer<Id> };
export function defineAction(action: unknown): Action {
  // Each member reads a narrower record than `Action`'s, which only the schema entry for `id` vouches for. The
  // return type does not infer `Id`, or a result typed `Action` where it lands would make the id `string`.
  return action as Action;
}
