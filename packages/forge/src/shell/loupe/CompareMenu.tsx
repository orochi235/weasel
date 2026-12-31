import { defineAction, type Action, type MenuDef } from '@weasel-js/routing';
import { useActionsRegistry, useMenuHost, useMenus } from '@weasel-js/routing/react';
import { type ConfigEntry, type ConfigSchema, isConfigBranch } from '@weasel-js/labkit/config';
import { type LensActionApi, type LensSampler, type LensSettings, type LensSources, type LoupePoint, setLensOps, shownSource } from '@weasel-js/labkit/loupe';
import { type PrefGroup, type PrefLeaf, pref } from '@weasel-js/prefs-schema';
import { useEffect, useMemo } from 'react';
import { type GlobalDeclarations, isForgePath } from '../globals';
import { declaredGlobal, type ForgeComparison } from './conditions';
import type { StoryGlobals } from '../../protocol/messages';
import type {} from '../../actionParamSchema';

/** The actions whose variants are the compare menu's rows, each setting the comparison of the lens it opened on.
 *  DPR rows have one of their own, which a lens showing no Pixels disables. */
export const COMPARE_WITH_ID = 'loupe.compare.with';
export const COMPARE_DPR_ID = 'loupe.compare.dpr';
/** Why a DPR row is disabled: a DPR changes only a Pixels capture. */
export const PIXELS_ONLY = 'Pixels only';
export const COMPARE_MENU_ID = 'loupe.compare';

const DPRS = [1, 2, 3] as const;

/** One row of the compare menu: the submenu it sits in, its label, and the comparison it sets. */
export interface CompareChoice {
  /** The action whose variant the row is. */
  action: typeof COMPARE_WITH_ID | typeof COMPARE_DPR_ID;
  /** Its variant's key. An option is keyed by its index, never its value: two values can print alike, and a dot in a
   *  path or a value would let two rows' keys meet. */
  key: string;
  /** The submenu it sits in: one per global, one for DPR, and one per arg path, apart however they are labeled. */
  groupKey: string;
  /** That submenu's label. */
  group: string;
  label: string;
  compare: ForgeComparison;
  /** Why the row cannot be chosen, where its option is disabled: the option's own reason, or `OPTION_DISABLED`. */
  unavailable?: string;
}

/** Why a row is disabled whose option is, where the option gives no reason of its own. */
export const OPTION_DISABLED = 'Disabled';

/** What a disabled option leaves its row: why it cannot be chosen. */
const availability = (o: { disabled?: boolean; disabledReason?: string }): { unavailable?: string } =>
  o.disabled ? { unavailable: o.disabledReason ?? OPTION_DISABLED } : {};

/** Each leaf of `shape` a comparison can set, by its dotted path: a boolean, or one with options. */
function argChoices(shape: Readonly<Record<string, ConfigEntry>>, at: string): CompareChoice[] {
  return Object.entries(shape).flatMap(([key, entry]) => {
    const path = at === '' ? key : `${at}.${key}`;
    if (isForgePath(path)) return [];
    if (isConfigBranch(entry)) return argChoices(entry.children, path);
    const options: readonly { value: unknown; label: string; disabled?: boolean; disabledReason?: string }[] =
      entry.kind === 'boolean'
        ? [
            { value: true, label: 'On' },
            { value: false, label: 'Off' },
          ]
        : (entry.annotations.options ?? []);
    return options.map((o, i): CompareChoice => ({
      action: COMPARE_WITH_ID,
      key: `arg.${path}.${i}`,
      groupKey: `arg:${path}`,
      group: `Arg ${path}`,
      label: o.label,
      compare: { kind: 'custom', args: { [path]: o.value } } as const,
      ...availability(o),
    }));
  });
}

/**
 * What a lens can be compared against: every declared global's options, DPR 1×, 2× and 3×, and the args of the
 * story under it that are booleans or have options. A global the story sets for itself wins over any copy's, so its
 * rows are disabled, naming the story's value.
 */
export function compareChoices(
  declarations: GlobalDeclarations,
  schema: ConfigSchema<unknown> | null,
  storyGlobals?: StoryGlobals,
): CompareChoice[] {
  const globals = Object.entries(declarations).flatMap(([key, declaration]) => {
    const declared = declaredGlobal(storyGlobals, key);
    return declaration.options.map((o, i): CompareChoice => ({
      action: COMPARE_WITH_ID,
      key: `global.${key}.${i}`,
      groupKey: `global:${key}`,
      group: declaration.label,
      label: o.label,
      compare: { kind: 'custom', globals: { [key]: o.value } } as const,
      ...(declared === undefined ? availability(o) : { unavailable: `The story declares ${declared}` }),
    }));
  });
  const dprs = DPRS.map((dpr): CompareChoice => ({
    action: COMPARE_DPR_ID,
    key: `dpr.${dpr}`,
    groupKey: 'dpr',
    group: 'DPR',
    label: `${dpr}×`,
    compare: { kind: 'custom', dpr } as const,
  }));
  return [...globals, ...dprs, ...(schema ? argChoices(schema.nodes, '') : [])];
}

/** The compare menu: a submenu per global, DPR, and arg, each row naming one variant of `COMPARE_WITH_ID`. */
export function compareMenuDef(choices: readonly CompareChoice[]): MenuDef {
  const groups = new Map<string, { label: string; rows: Record<string, PrefLeaf> }>();
  for (const choice of choices) {
    let group = groups.get(choice.groupKey);
    if (!group) {
      group = { label: choice.group, rows: {} };
      groups.set(choice.groupKey, group);
    }
    group.rows[`c${Object.keys(group.rows).length}`] = pref.action(`${choice.action}:${choice.key}`);
  }
  const submenus: Record<string, PrefGroup> = {};
  [...groups.values()].forEach(({ label, rows }, n) => {
    submenus[`g${n}`] = pref.group(label, rows, { as: 'menu' });
  });
  return { id: COMPARE_MENU_ID, menu: pref.group('', submenus) };
}

/** A request to show the menu: where, on which lens, whether it shows Pixels, and the choices for it. `seq` changes
 *  on every open. */
export interface CompareMenuRequest {
  seq: number;
  client: LoupePoint;
  lensId: string;
  /** Whether the lens shows Pixels, the only source a DPR changes. */
  pixels: boolean;
  choices: readonly CompareChoice[];
}

const ANY_DPR: ForgeComparison = { kind: 'custom', dpr: 1 };

/**
 * Whether a lens with `settings` shows a Pixels capture, the only thing a DPR changes, once it compares something as
 * a row of the menu has it do: a Difference lens shows Pixels only then.
 */
export function showsPixels(
  settings: LensSettings<ForgeComparison> | null,
  sources: LensSources<ForgeComparison>,
  at?: LensSampler,
): boolean {
  if (settings === null) return false;
  return shownSource({ ...settings, compare: settings.compare ?? ANY_DPR }, sources, at).source?.kind === 'pixels';
}

/** The compare menu's two actions, a variant per row, each setting the comparison on the lens `request` opened on. */
export function compareActions(api: LensActionApi<ForgeComparison>, request: CompareMenuRequest): Action[] {
  const one = (id: CompareChoice['action'], label: string, enabledAll: () => true | string): Action => {
    const choices = request.choices.filter((c) => c.action === id);
    // A row's params carry its choice's comparison, by which its option's availability is found.
    const enabled = (params?: Readonly<Record<string, unknown>>): true | string => {
      const all = enabledAll();
      if (all !== true) return all;
      return choices.find((c) => c.compare === params?.compare)?.unavailable ?? true;
    };
    return defineAction({
      id,
      label,
      group: 'loupe',
      enabled: (_deps, _at, _carried, params) => enabled(params),
      variants: choices.map((c) => ({ key: c.key, label: `${c.group}: ${c.label}`, params: { compare: c.compare, lensId: request.lensId } })),
      invoker: {
        timing: 'immediate',
        run(_deps, params) {
          const lensId = params?.lensId ?? api.current();
          const compare = params?.compare;
          if (lensId !== null && compare && enabled(params) === true) api.apply(setLensOps(api.scene, lensId, { compare }));
        },
      },
    });
  };
  return [
    one(COMPARE_WITH_ID, 'Compare with', () => true),
    one(COMPARE_DPR_ID, 'Compare at DPR', () => (request.pixels ? true : PIXELS_ONLY)),
  ];
}

/** Props for `CompareMenu`. */
export interface CompareMenuProps {
  api: LensActionApi<ForgeComparison>;
  request: CompareMenuRequest | null;
}

const NO_CHOICES: readonly CompareChoice[] = [];

/** Registers the compare menu's actions for the lens asked about and opens the menu on it, at each request; the
 *  actions go again once that menu closes. */
export function CompareMenu({ api, request }: CompareMenuProps) {
  const registry = useActionsRegistry();
  const host = useMenuHost();
  const choices = request?.choices ?? NO_CHOICES;
  const defs = useMemo(() => [compareMenuDef(choices)], [choices]);
  useMenus(defs);
  useEffect(() => {
    if (!registry || !host || !request) return;
    const offs = compareActions(api, request).map((a) => registry.register(a));
    let held = true;
    let unsubscribe = () => {};
    const drop = () => {
      if (!held) return;
      held = false;
      unsubscribe();
      for (const off of offs) off();
    };
    // Opened after the registrations, which its rows resolve against.
    const opened = host.open({ menu: COMPARE_MENU_ID, client: request.client, source: 'keyboard' }) ? host.current()?.seq : undefined;
    if (opened === undefined) {
      drop();
      return;
    }
    // A menu closes before it runs the row picked, so the actions stay until that run has happened.
    unsubscribe = host.subscribe(() => {
      if (host.current()?.seq !== opened) queueMicrotask(drop);
    });
    return drop;
  }, [registry, host, api, request]);
  return null;
}
