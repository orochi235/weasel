import { prefRootConditionReader } from '@weasel-js/prefs-kernel/internal';
import type { MenuEntry } from '@weasel-js/menu';
import {
  prefConditionHolds, type PrefConditionJudge, type PrefConditionReader, type PrefGroup, type PrefLeaf, type PrefSection,
} from '@weasel-js/prefs-schema';
import type { Point } from '@weasel-js/geom';
import type { ActionEnabledResult } from '../interactions/actions/actionEnabled';
import type { Action } from '../interactions/actions/action';
import type { ActionDeps } from '../interactions/actions/invoker';
import type { UiOngoingControl } from '../interactions/dispatcher/contract/dispatcherApi';
import type { MenuAccess } from './compoundRows';

/** What resolving reads: the registered actions, each one's deps, how to run
 *  one, and the values behind the schema's value leaves. */
export interface MenuSources {
  actions(): readonly Action[];
  depsFor(action: Action): ActionDeps | undefined;
  /** Whether `action`'s `eligible` rule lets it run now, in the view `viewId` where the row's params or the action's tunings name one. A row it
   *  refuses is disabled. Absent, every action may. */
  eligible?(action: Action, viewId?: string | null): boolean;
  /** The active scope's admission for the row's action and params, when supplied by the host. */
  runState?(action: Action, params: Readonly<Record<string, unknown>>): ActionEnabledResult;
  trigger(id: string, params?: Record<string, unknown>): boolean;
  /** Opens an ongoing action as the registry's `begin` does, which `trigger` never runs: a change in such an action's
   *  settings submenu opens it here and commits at once. Absent, that change goes to `trigger`. */
  begin?(id: string, params?: Record<string, unknown>): Pick<UiOngoingControl, 'end'> | null;
  /** The value at a leaf's dotted path. Booleans, enums, and numbers are left
   *  out of a menu without both this and `onChange`; colors, strings, objects,
   *  lists, maps, unions, fields and paints without this; and `showIf`/`enableIf`
   *  are checked only with it. */
  values?(path: string): unknown;
  /** Whether the values behind this path disagree. */
  mixedAt?(path: string): boolean;
  /** Whether the host disables the row at this path. */
  disabledAt?(path: string): boolean;
  onChange?(path: string, value: unknown): void;
  /** Told after a change in an action's settings submenu, which runs the action rather than `onChange`. What draws the
   *  menu resolves it again after either, since a value written can add or take away rows. */
  valuesChanged?(): void;
  /** The schema an `alias` leaf's `of` is read in, and a `field` leaf offers the leaves of. Default: the menu's own. */
  over?: PrefGroup | PrefSection;
  /** The rows of an app-defined leaf, which a menu otherwise leaves out. `values` and `onChange` read and write
   *  where the leaf sits, inside an object or a list entry as at the top. */
  customRows?(leaf: PrefLeaf, at: MenuCustomAt): readonly MenuEntry[];
}

/** Where {@link MenuSources.customRows} draws a leaf: the row key, the value's path, and how to reach it. */
export interface MenuCustomAt extends MenuAccess {
  key: string;
  path: string;
  disabled: boolean;
}

/** What a menu's rows are drawn in. */
export interface Ctx {
  src: MenuSources;
  byId: Map<string, Action>;
  /** The schemas drawn, each a contribution to the menu; an alias or a `field` in one may name a leaf of another. */
  roots: readonly PrefGroup[];
  read?: PrefConditionReader;
  at?: Point;
  params?: Record<string, unknown>;
  /** The path of the list or map entry the rows sit in, which a condition reading `from: 'item'` names its paths under. */
  entry?: string;
  /** The rows sit in a leaf that is a readout, which leaves every one of them disabled whatever a condition reads. */
  readout?: boolean;
  /** The paths of the compound leaves the rows sit in, by which an alias back to one of them ends. */
  inside: ReadonlySet<string>;
  /** The ids of the actions whose settings the rows sit in, by which an action in its own form ends. */
  forms: ReadonlySet<string>;
}

/** `ctx` reading and writing through `access`, inside the list or map entry at `entry`. */
export function through(ctx: Ctx, access: MenuAccess, entry = ctx.entry): Ctx {
  const { values, onChange } = access;
  const { onChange: _outer, ...src } = ctx.src;
  return {
    ...ctx,
    src: { ...src, values, ...(onChange ? { onChange } : {}) },
    entry,
    read: prefRootConditionReader((p, from) => (from === 'item' ? (entry === undefined ? undefined : values(`${entry}.${p}`)) : values(p))),
  };
}

/** Whether a condition holds where `ctx` reads; every one does where nothing is read. */
export const holdsIn = ({ read }: Ctx): PrefConditionJudge => (condition) => read === undefined || prefConditionHolds(condition, read);
