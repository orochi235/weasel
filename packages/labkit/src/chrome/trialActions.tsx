import {
  type PrefAlias,
  prefAliasTarget,
  prefCanAuto,
  prefHoldsValue,
  prefValueOrDefault,
} from '@weasel-js/prefs';
import { copyText } from '@weasel-js/react';
import { useRef, useState } from 'react';
import { resolveAutoConfig } from '../config/autoConfig';
import { withAutoReports } from '../config/autoReports';
import { configLeafAt, configLeaves } from '../config/leaves';
import { overValuesIn, withOverValues } from '../config/over';
import { writesOver } from '../config/overOwner';
import { configValueAt, withConfigValueAt } from '../config/path';
import { isEncodedLeaf } from '../config/storedDefault';
import type { ResolvedConfig } from '../config/types';
import { icon } from '../icons.gen';
import { TitleBarButton } from './regions/TitleBarRegion';
import type { ToolbarItem, TrialChromeContext, TrialContribution } from './types';

/** The chord that saves a snapshot of the focused trial, as the trial's keys match it and its button shows it. */
export const SNAPSHOT_SHORTCUT = { key: 's', mod: true } as const;

/** What the settings panel reads: the trial's config, and the lab's values for a schema it is drawn over. */
export function settingsConfig(ctx: TrialChromeContext): Record<string, unknown> {
  const own = ctx.config as Record<string, unknown>;
  return ctx.configSchema.over && ctx.overValues
    ? withOverValues(own, ctx.overValues, ctx.configSchema.over)
    : own;
}

/** A number JSON cannot write, by the name a config reads back (`"Infinity"`), and a cleared value as `null`. */
const settingsReplacer = (_key: string, value: unknown): unknown => {
  if (value === undefined) return null;
  return typeof value === 'number' && !Number.isFinite(value) ? String(value) : value;
};

/** `config` with each auto path nothing resolved or reported at its default, as the Settings panel reads it. An
 *  encoded leaf holds nothing at its default, so it stays absent. */
function withAutoDefaults(
  schema: ResolvedConfig,
  config: unknown,
  auto: ReadonlySet<string>,
): unknown {
  let out = config;
  for (const [path, leaf] of configLeaves(schema.group)) {
    if (!auto.has(path) || !prefCanAuto(leaf) || isEncodedLeaf(leaf)) continue;
    if (configValueAt(out, path) !== undefined) continue;
    out = withConfigValueAt(out, path, prefValueOrDefault(leaf, undefined));
  }
  return out;
}

/** `values`, the lab's values for the schema the trial is drawn over, with each leaf of it the trial shows through
 *  an alias at its default where the lab holds nothing for it, as the Settings panel shows it. Only aliased paths:
 *  those are the settings this trial shows. An encoded leaf holds nothing at its default, so it stays absent. */
function withAliasDefaults(
  schema: ResolvedConfig,
  values: Record<string, unknown>,
): Record<string, unknown> {
  let out = values;
  for (const [, leaf] of configLeaves(schema.group)) {
    if (leaf.kind !== 'alias') continue;
    // A custom leaf's `kind` is any string, so the test does not narrow the union.
    const target = prefAliasTarget(leaf as PrefAlias, (path) => configLeafAt(schema, path));
    if (!target || !writesOver(schema, target.path)) continue;
    if (!prefHoldsValue(target.leaf) || isEncodedLeaf(target.leaf)) continue;
    if (configValueAt(out, target.path) !== undefined) continue;
    out = withConfigValueAt(out, target.path, prefValueOrDefault(target.leaf, undefined));
  }
  return out;
}

/** The trial's settings as JSON, at the values it runs with: each auto path at the value its instrument reported,
 *  else its resolved one, else its default, as the Settings panel shows it. */
export function settingsJson(ctx: TrialChromeContext): string {
  const resolved = resolveAutoConfig(ctx.configSchema, ctx.config, ctx.auto);
  const reported = withAutoReports(resolved, ctx.reported, ctx.auto, ctx.configSchema);
  const config = withAutoDefaults(ctx.configSchema, reported, ctx.auto);
  // The panel reads the lab's whole `over` store; the copy keeps only the trial's schema's share of it.
  const { over } = ctx.configSchema;
  const overValues = over
    ? withAliasDefaults(ctx.configSchema, ctx.overValues ? overValuesIn(ctx.overValues, over) : {})
    : undefined;
  return JSON.stringify(settingsConfig({ ...ctx, config, overValues }), settingsReplacer, 2);
}

/** Copy settings as JSON. A page with no clipboard access (plain HTTP on a LAN host), or a refused write, leaves
 *  the button reading "Copy failed" until a copy takes. The button reads the latest press's outcome, whichever
 *  write settles last. */
function CopySettings({ ctx }: { ctx: TrialChromeContext }) {
  const [failed, setFailed] = useState(false);
  const presses = useRef(0);
  const item: ToolbarItem = {
    icon: icon('core:copy'),
    label: failed ? 'Copy failed' : 'Copy settings as JSON',
    showLabel: failed,
    danger: failed,
    onActivate: () => {
      const press = ++presses.current;
      void copyText(settingsJson(ctx)).then((took) => {
        if (press === presses.current) setFailed(!took);
      });
    },
  };
  return <TitleBarButton item={item} ctx={ctx} />;
}

/** The snapshot loader, once there is a snapshot to load, and the title bar's actions on the trial itself. */
export function trialActions(ctx: TrialChromeContext): TrialContribution[] {
  const out: TrialContribution[] = [];
  if (ctx.savedSnapshots.length > 0) {
    out.push({
      id: 'snapshot-load',
      region: 'toolbar',
      group: 'trial',
      end: true,
      item: {
        kind: 'menu',
        label: 'Load snapshot',
        entries: (c) =>
          c.savedSnapshots.map((sn) => ({
            kind: 'item',
            key: sn.id,
            label: sn.name,
            run: () => c.loadSnapshot(sn.id),
          })),
      },
    });
  }
  if (ctx.canExpand) {
    out.push({
      id: 'expand',
      region: 'titlebar',
      end: true,
      item: {
        icon: icon('ui:fullscreen'),
        label: 'Expand trial',
        pressed: ctx.expanded,
        onActivate: ctx.toggleExpanded,
      },
    });
  }
  out.push({
    id: 'clone',
    region: 'titlebar',
    end: true,
    item: { icon: icon('ui:clone'), label: 'Clone trial', onActivate: ctx.clone },
  });
  out.push({
    id: 'reset',
    region: 'titlebar',
    end: true,
    item: { icon: icon('ui:reset'), label: 'Reset trial', onActivate: ctx.reset },
  });
  if (Object.keys(ctx.configSchema.group.children).length > 0) {
    out.push({
      id: 'copy-settings',
      region: 'titlebar',
      end: true,
      render: (c) => <CopySettings ctx={c} />,
    });
  }
  out.push({
    id: 'snapshot',
    region: 'titlebar',
    end: true,
    item: {
      icon: icon('ui:snapshot'),
      label: 'Save snapshot',
      shortcut: SNAPSHOT_SHORTCUT,
      onActivate: () => ctx.saveSnapshot(),
    },
  });
  out.push({
    id: 'close',
    region: 'titlebar',
    end: true,
    item: {
      icon: icon('ui:close'),
      label: 'Close trial',
      danger: true,
      disabled: ctx.isLastTrial,
      disabledReason: 'It is the last trial',
      onActivate: ctx.close,
    },
  });
  return out;
}
