import type { ReactNode } from 'react';
import { applyPrefConditions, orderPrefGroup, createAliasTargets, prefJudge, prefValueAt, prefReader, prefValueOrDefault, createValuesSource, type PrefsSource, type PrefAlias, type PrefAliasTargets, type PrefEntry, type PrefGroup, type PrefSection } from '@weasel-js/prefs';
import type { LiveControl } from '../Prefs/form/commitPolicy';
import { entryApplier, type EntryAt } from '../Prefs/entries/entry';
import { useParamsPolicy } from '../Prefs/form/useParamsPolicy';
import { aliasDisabledAt } from '../Prefs/schemaReads/aliasDisabledAt';
import { paneChildren } from '../Prefs/pane/PrefsPane';
import { pathIsMixed, type WalkCtx } from '../Prefs/row/PrefsRow';
import { prefFieldChoices, type PrefFieldChoice } from '../Prefs/schemaReads/schema';
import { PropertyList } from '../Properties/lists/PropertyList';
import { PropertyRow } from '../Properties/row/PropertyRow';
import { shows } from '../Field/fieldSemantics';
import { leafRowHolds, leafRowStyle } from '../Prefs/row/leafRowChrome';
import { leafRendererOf } from '../PrefsSource/rendererOf';
import type { LeafCell } from '../PanelCells/cells';
import type { LeafContext, LeafRenderer } from '../PanelCells/renderContext';
import { renderBuiltin } from '../PanelCells/renderLeaf';
import { Bar, type BarProps } from '../Bar/Bar';
import { childKeysAt } from '../Bar/reorder/barOrder';
import { withBarLabel } from '../Bar/fields/renderBarLeaf';
import { drawsBarForm, type ControlForm } from '../ActionButton/controlForm';
import { barCells as cellsOf } from './barCells';
import { barSource, nestedValues } from './barValues';
import { barLeafName, barNodeChildren, groupBarNodes, shownBarNodes, type BarCell, type BarLeafNode } from './barNodes';

/** Props for {@link PrefsBar}: a `Bar`'s, but for its children, which the schema draws. */
export interface PrefsBarProps extends Omit<BarProps, 'children' | 'keysOf'> {
  /**
   * What the bar holds, as a `PrefGroup`: a group's key is a segment of its
   * leaves' paths. A leaf is a cell. A nested `section` or `bar` is a run
   * between dividers, and a nested `page`, `tab`, or `panel` opens from a
   * button.
   */
  schema: PrefGroup;
  /** Each leaf's value, keyed by dotted path, or a nested tree of values (read as a value above the path). A path with no entry shows its leaf's default, as a params surface does. */
  values?: Readonly<Record<string, unknown>>;
  /** A leaf edit, as the dotted path it was declared at and its new value. */
  onChange?: (path: string, value: unknown) => void;
  /** Paths whose sources disagree, drawn as the control's mixed state. */
  mixed?: ReadonlySet<string>;
  /** Control overrides, by dotted path or by leaf kind. An alias is asked for by its own path, then by its target's. */
  renderers?: Record<string, LeafRenderer>;
  /** The schema this one's `alias` leaves point into. Default: this schema itself. A bar drawn from a schema of
   *  aliases into another passes that other: each alias is drawn as the leaf of it at the alias's path, reads and
   *  writes `values` at that path, and is hidden and disabled by that leaf's conditions as well as its own. A
   *  condition of this schema's own may read a setting of that one too: a path no leaf here holds is compared as
   *  the leaf of that schema there shows it: its entry in `values`, else its default. */
  over?: PrefGroup | PrefSection;
  /** Cells drawn after the schema's, on the same line. */
  children?: ReactNode;
}

/**
 * A `Bar` drawn from a schema: fields in their bar forms, actions as
 * buttons, in the order the group lists them, then its own children. It has
 * no frame of its own unless `framed`; the host gives it the strip it sits on.
 *
 * Inside a curved `Along` each item is centered on its spot and tipped to it, drawn as on a straight bar, and
 * `'menu'` puts the More button at the run's far end; `'scroll'` keeps an offset along the run, moved by wheel, drag or
 * focus, and clips the run at the shape's ends.
 */
export function PrefsBar(props: PrefsBarProps) {
  const { schema, values, onChange, mixed, renderers, over: overProp, children, ...bar } = props;
  const fields = prefFieldChoices(schema);
  const tree = nestedValues(values);
  const read = prefReader(schema, tree, overProp);
  const over = overProp ?? schema;
  const targets = createAliasTargets(over, (entry) => prefJudge(over, read, entry));
  const judge = (entry?: PrefEntry) => prefJudge(schema, read, entry, overProp);
  // Ordered whole, so a child its conditions hide still holds its place.
  const ordered = orderPrefGroup(schema, props.order);
  const { shown, disabled, active } = applyPrefConditions(ordered, judge(), { aliasOver: over, aliasHolds: targets.holds });
  const entryAt = entryApplier(judge, false, { aliasOver: over, aliasHolds: targets.holds });
  const { settles, textWaitMs } = useParamsPolicy('panel');
  // As a form's source does: a path the bar draws disabled is held, so a reset passes it by.
  const stateAt = (path: string) => ({ enabled: !disabled.has(path), shown: true, active: active.has(path) });
  const source = barSource(schema, overProp, read, onChange, mixed, stateAt, overProp && prefReader(overProp, tree));
  const draw: Draw = { schema, values: tree, mixed, renderers, onChange, source, fields, disabled, active, entryAt, targets, settles, textWaitMs };
  const open = (group: PrefGroup, path: string) => <GroupBody draw={draw} group={group} path={path} />;
  // A menu has no mixed check, so a mixed path reads as holding nothing, as an action's settings submenu shows one.
  const menu = { mixedAt: (path: string) => mixed?.has(path) === true, values: (path: string) => (mixed?.has(path) ? undefined : read(path)), onChange, over, disabledAt: (path: string) => disabled.has(path) };
  const nodes = shown === null ? [] : shownBarNodes(groupBarNodes(shown, '', open, menu), (node) => shownNode(node, draw));
  return (
    <Bar
      {...bar}
      lead={props.lead ?? schema.lead}
      icon={props.icon ?? schema.icon}
      overflow={props.overflow ?? schema.overflow}
      keysOf={(container) => childKeysAt(ordered, container)}
    >
      {barNodeChildren(nodes, { cells: (leaves) => barCells(leaves, draw) })}
      {children}
    </Bar>
  );
}

interface Draw {
  /** The bar's schema, before its conditions. */
  schema: PrefGroup;
  values: Readonly<Record<string, unknown>>;
  mixed: ReadonlySet<string> | undefined;
  renderers: Record<string, LeafRenderer> | undefined;
  onChange: ((path: string, value: unknown) => void) | undefined;
  /** Every cell's source: the bar's values over its schema, a leaf holding nothing read at its default. */
  source: PrefsSource;
  fields: readonly PrefFieldChoice[];
  /** Paths of the leaves and fields a failed `enableIf` disables. */
  disabled: ReadonlySet<string>;
  /** Paths of the actions whose `activeIf` holds. */
  active: ReadonlySet<string>;
  /** Answers the conditions that read an entry of a list or a map, for that entry. */
  entryAt: EntryAt;
  /** The schema the bar's aliases point into, as its conditions leave it: what an alias is drawn from. */
  targets: PrefAliasTargets;
  settles: Readonly<Record<LiveControl, boolean>>;
  textWaitMs: number;
}

/** `node` as the bar draws it: an alias as the leaf it shows, unless a renderer of the kind draws aliases itself. */
function shownNode(node: BarLeafNode, draw: Draw): BarLeafNode {
  if (node.leaf.kind !== 'alias' || draw.renderers?.alias) return node;
  const shown = draw.targets.shown(node.leaf as PrefAlias);
  return shown ? { path: node.path, at: shown.path, leaf: shown.leaf } : node;
}

/** Neighboring leaves as cells, a run of paired flags fused into one. */
function barCells(leaves: readonly BarLeafNode[], draw: Draw): BarCell[] {
  return cellsOf(leaves, (node) => leafCell(node, 'bar', draw), draw.renderers);
}

function leafCell({ path: own, leaf, at }: BarLeafNode, surface: ControlForm, draw: Draw): LeafCell {
  const { values, mixed, renderers, onChange, fields } = draw;
  const path = at ?? own;
  const isMixed = mixed?.has(path) === true;
  // Read where the conditions read it, an entry above the path included.
  const shown = isMixed ? undefined : prefValueOrDefault(leaf, prefValueAt(values, path));
  const ctx: LeafContext = {
    path,
    ...(at === undefined ? {} : { rowPath: own }),
    pref: leaf,
    value: shown,
    mixed: isMixed,
    unset: !isMixed && shown === undefined,
    each: isMixed ? [] : [shown],
    setValue: (v) => onChange?.(path, v),
    // One set of values, so there is one prior value to derive from.
    update: (fn) => onChange?.(path, fn(shown)),
    // A field of an object the targets disagree on is written at its own path, so each target keeps its others.
    mixedAt: (under, below = false) => pathIsMixed(mixed, under, below),
    setValueAt: (under, v) => onChange?.(under, v),
    source: draw.source,
    setAuto: () => {},
    fields,
    disabled: draw.disabled.has(own),
    // The cell answers by the bar's own schema, at its own path; what is inside an alias's by its target's.
    disabledAt: at === undefined ? (under) => draw.disabled.has(under) : aliasDisabledAt(draw.targets, draw.disabled.has(own), at),
    ...(draw.active.has(own) ? { active: true } : {}),
    activeAt: at === undefined ? (under) => draw.active.has(under) : draw.targets.activeAt,
    entryAt: at === undefined ? draw.entryAt : draw.targets.entryAt,
    settles: draw.settles,
    textWaitMs: draw.textWaitMs,
  };
  return {
    key: own,
    leaf,
    ctx,
    ariaLabel: leaf.name,
    render: () => {
      const custom = leafRendererOf(renderers, ctx, leaf.kind);
      if (!custom) return renderBuiltin(ctx, leaf.name, renderers, { selectionKey: own, surface });
      return drawsBarForm(surface) ? withBarLabel(leaf, custom(ctx)) : custom(ctx);
    },
  };
}

/** A leaf as a labeled row, as a popover holds it. */
function leafRow(node: BarLeafNode, draw: Draw): ReactNode {
  const control = leafCell(node, 'row', draw).render();
  if (!shows(control)) return null;
  const { leaf, path } = node;
  const custom = leafRendererOf(draw.renderers, { path: node.at ?? path, rowPath: node.at === undefined ? undefined : path }, leaf.kind) !== undefined;
  if (leafRowStyle(leaf, custom) !== 'labeled') return <div key={path}>{control}</div>;
  return (
    <PropertyRow key={path} label={barLeafName(leaf)} description={leaf.description} group holds={leafRowHolds(leaf, custom)} disabled={draw.disabled.has(path)} disabledReason={leaf.disabledReason}>
      {control}
    </PropertyRow>
  );
}

const ignore = (): void => {};

/** A group a bar opens from a button: its nested groups as a form's pane draws them, and its leaves as the bar's rows. */
function GroupBody({ draw, group, path }: { draw: Draw; group: PrefGroup; path: string }): ReactNode {
  const { values } = draw;
  const onChange = draw.onChange ?? ignore;
  const ctx: WalkCtx = {
    // The bar draws its own leaves: the source answers only what the pane's groups ask of it.
    source: createValuesSource(group, () => values, onChange, { mixed: draw.mixed, over: draw.source.over ?? draw.schema }),
    values,
    onChange,
    mixed: draw.mixed,
    fields: draw.fields,
    targets: draw.targets,
    unconditioned: draw.schema,
    disabled: draw.disabled,
    active: draw.active,
    entryAt: draw.entryAt,
    settles: draw.settles,
    textWaitMs: draw.textWaitMs,
    leaves: {
      row: (node) => (node.leaf.hidden === true ? null : leafRow(shownNode(node, draw), draw)),
      cells: (leaves) => barCells(leaves, draw),
    },
  };
  return <PropertyList>{paneChildren(ctx, Object.entries(group.children), path, 1)}</PropertyList>;
}
