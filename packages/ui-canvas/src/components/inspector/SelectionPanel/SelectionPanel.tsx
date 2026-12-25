import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type { SelectionApi } from '@weasel-js/routing';
import type { UnitScope } from '@weasel-js/quantity';
import { useLatest, useStableByContent } from '@weasel-js/react';
import {
  asNodeId,
  nodeTraitsOf,
  paintAbove,
  routeKind,
  type FeaturePreset,
  type NodePropertiesEntry,
  type NodeRoutingEntry,
  type Scene,
} from '@weasel-js/core';
import { nodeRecord, warnUnwritable } from './commitLeaf';
import { leafWrites } from './leafWrites';
import { panelSource } from '@weasel-js/ui/components/PanelCells';
import { PrefsSource } from '@weasel-js/ui/components/PrefsSource';
import type { LeafRenderer } from '@weasel-js/ui/components/PanelCells';
import { kindBreakdown, nodeLeafValue, panelEntryOf, panelRowsOf, type PanelRecord, type PanelVariantAt } from '@weasel-js/ui/components/PanelCells';
import type { AnyNode } from './nodeModel';
import { prefVariantOf, type PrefGroup, type PrefSection } from '@weasel-js/prefs';
import { conditionedSections } from '@weasel-js/ui/components/PanelCells';
import type { MarkHiddenProps } from '@weasel-js/ui/components/Prefs';
import { prefFieldChoices } from '@weasel-js/ui/components/Prefs';
import { useSelectedRow, type PrefSelectHow } from '@weasel-js/ui/components/Prefs';
import { useParamsPolicy } from '@weasel-js/ui/components/Prefs';
import type { PanelCellScope } from '@weasel-js/ui/components/PanelCells';
import { panelSections } from '@weasel-js/ui/components/PanelCells';
import { sectionsInScopes } from './scopes';
import { PanelMarksContext, panelMarkedPaths, panelDraws, type PanelMarks } from '@weasel-js/ui/components/PanelCells';
import s from './SelectionPanel.module.css';
import { holdScope, type HoldProps } from '@weasel-js/ui/components/Disabled';
import { compositeKey, identityKeyOf, sameList } from '@weasel-js/registry';



/** Props for {@link SelectionPanel}. */
export interface SelectionPanelProps<TData, TLayer extends string, TPose> extends MarkHiddenProps, HoldProps {
  /** The scene handle (`useScene`). The panel subscribes itself, so it
   *  re-renders on scene mutations regardless of parent renders. */
  scene: Scene<TData, TLayer, TPose>;
  /** Selection handle (`useSelection`): the nodes the panel edits. Only `current` is read. */
  selection: Pick<SelectionApi, 'current'>;
  /** The presets the canvas runs (`<SceneCanvas features>`): the routing and
   *  properties their node kinds bring are read from them, ahead of
   *  `routing` and `properties`, as `nodeTraitsOf` merges them. */
  features?: readonly FeaturePreset[];
  /** Properties-trait entries, e.g. core's `defaultNodeProperties` /
   *  `inferredNodeProperties` (+ consumer extras). A later entry of a name
   *  replaces an earlier one. Default `inferredNodeProperties`. Memoize or hoist. */
  properties?: readonly NodePropertiesEntry[];
  /** Routing-trait classifiers used to derive each node's kind — pass
   *  the same list the canvas's `routing` prop takes. Default
   *  `inferredNodeRouting`, as on the canvas. Memoize or hoist. */
  routing?: readonly NodeRoutingEntry[];
  /** Control overrides / app-defined kinds (PrefsForm-style). Keys are
   *  leaf paths (`data.fill`, checked first) or leaf kinds (`color`);
   *  an alias is asked for by its own key, then by its target's path.
   *  A renderer returning `null` collapses its leaf (and the row, when
   *  every leaf in it collapses). */
  renderers?: Record<string, LeafRenderer>;
  /**
   * The schema the properties schemas' `alias` leaves point into. Default:
   * each kind's own. A panel drawn from layouts of aliases into another
   * schema passes that other: each alias row is drawn as the leaf of it at
   * the alias's path, reads that path of every selected node and writes
   * there, and is hidden and disabled by that leaf's conditions as well as
   * its own. A `PrefGroup`'s keys are steps of the node path (`data`, then
   * `fill`); a `PrefSection`'s leaf keys are whole node paths. A condition
   * of a kind's own schema may read a setting of that one too: a path no
   * leaf of the kind holds is read there, as the panel reads a leaf of its
   * own: a node holding nothing at the path reads as the leaf's default
   * only where the leaf is `absentIsDefault`.
   */
  over?: PrefGroup | PrefSection;
  /** The scene's outermost unit scope. Given, a field whose leaf measures a
   *  length shows it in the unit scopes the selected nodes share, through
   *  `prefLeafInUnitScopes`; what is typed is still stored in world units. */
  units?: UnitScope;
  /** Kind → header label. Default: capitalized kind name. */
  kindLabel?: (kind: string) => string;
  /** Rendered when the selection is empty. */
  emptyState?: ReactNode;
  /**
   * What to mark: a leaf by its key in the schema (`data.fill`), a field of
   * an object leaf under its leaf's (`data.stroke.width`), and a top-level
   * section drawn under a heading, as a tab, or as a panel by its own key.
   * Leaves a `pair` draws in one row share its mark.
   * Each time the last one changes the panel brings it into view, opening
   * the tab that holds it. A path the panel draws no row for marks the row
   * it lies inside, or nothing.
   */
  marked?: readonly string[];
  /** The reader pressed or focused into a row, reported as `marked` names
   *  it: a paired row as its first leaf, and a section's heading, tab, or
   *  panel as the section's key. `how.toggle` is true when Cmd or Ctrl was
   *  held. A press on one of several marked rows is reported on its click. */
  onMark?: (path: string, how: PrefSelectHow) => void;
  className?: string;
}

const NO_MARKS: readonly string[] = [];
const LOCKED = 'Locked';

/** The variant a union at `path` draws over `records`: the one they all hold, or none where they differ. */
function variantFor(records: readonly PanelRecord[], ...[path, union]: Parameters<PanelVariantAt>): string | null {
  const keys = new Set(records.map((r) => prefVariantOf(union, nodeLeafValue(union, r.valueAt(path)))?.[0] ?? null));
  return keys.size === 1 ? [...keys][0]! : null;
}

const defaultKindLabel = (kind: string): string =>
  kind.length === 0 ? kind : kind[0].toUpperCase() + kind.slice(1);

/**
 * Pre-baked selection properties panel. Shows the selected nodes' kind
 * and the properties-trait schema for that kind; multi-selections show
 * the intersection of the kinds' schemas with per-field Mixed state.
 * Edits commit as one labeled `scene.batch` fan-out per gesture.
 */
export function SelectionPanel<TData, TLayer extends string, TPose>(
  props: SelectionPanelProps<TData, TLayer, TPose>,
) {
  const {
    scene,
    selection,
    renderers,
    kindLabel = defaultKindLabel,
    emptyState = null,
    className,
  } = props;

  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  const { properties, routing } = useMemo(
    () => nodeTraitsOf(props.features, { routing: props.routing, properties: props.properties }),
    [props.features, props.routing, props.properties],
  );
  const traits = useLatest({ properties, routing });
  const writes = useMemo(
    () => leafWrites(scene, (node) =>
      panelEntryOf(traits.current.properties, routeKind(traits.current.routing, node.data, node))?.settle),
    [scene, traits],
  );
  // A control that goes away mid-edit (a live-typed field's draft waiting on its blur) ends no edit of its own.
  useEffect(() => () => writes.cancelAll(), [writes]);

  const nodes = selection.current
    .map((id) => scene.get(asNodeId(id)))
    .filter((n): n is NonNullable<typeof n> => n != null) as readonly AnyNode[];

  // A selection handed in from outside the scene's may hold locked nodes, which no edit reaches.
  const locked = nodes.every((n) => scene.isLocked(n.id));
  const kinds = nodes.map((n) => routeKind(routing, n.data, n));
  const records = nodes.map((n) => nodeRecord(n, (node) => paintAbove(scene, node as never)));
  // Every record is shown, a locked one in the Mixed state too; only those an edit reaches decide a reset.
  const editable = records.filter((_, i) => !scene.isLocked(nodes[i]!.id));
  // The scene is part of it: another scene handed in with nodes of the same ids starts each control's memory over.
  const selectionKey = compositeKey([identityKeyOf(scene), ...nodes.map((n) => n.id)]);
  const scope = conditionedSections(kinds, properties, records, renderers?.alias !== undefined, props.markHidden === true, props.over);
  const sections = sectionsInScopes(scope.sections, scene, nodes, props.units);
  const panelLeaves = sections.flatMap(panelRowsOf).flatMap((row) => row.leaves);
  warnUnwritable(kinds, panelLeaves);
  const leaves = new Map(panelLeaves.map(({ path, leaf }) => [path, leaf] as const));
  const fields = prefFieldChoices({ name: '', members: Object.fromEntries(leaves) });
  const { settles, textWaitMs } = useParamsPolicy('panel');
  // Built before the marks, which a leaf its renderer draws as nothing cannot carry.
  const cells: PanelCellScope = {
    records,
    editable,
    renderers,
    commit: (leaf, next) => writes.commit(selection, leaf, next),
    draft: (leaf, next) => writes.draft(selection, leaf, next),
    cancel: (leaf) => writes.cancel?.(leaf),
    source: panelSource({
      records,
      editable,
      leaves: panelLeaves,
      selection,
      writes,
      disabled: scope.disabled,
      hidden: scope.hidden,
      active: scope.active,
    }),
    selectionKey,
    fields,
    disabled: scope.disabled,
    active: scope.active,
    hidden: scope.hidden,
    entryAt: scope.entryAt,
    targets: scope.targets,
    settles,
    textWaitMs,
  };
  const variantAt: PanelVariantAt = (path, union) => variantFor(records, path, union);
  const draws = panelDraws(sections, cells);
  const shown = useStableByContent(panelMarkedPaths(sections, props.marked ?? NO_MARKS, renderers, variantAt, draws), sameList);
  // The last mark as asked, while the panel draws it: a tab holding one it draws nothing for does not open.
  const last = (props.marked ?? NO_MARKS).at(-1);
  const asked = last !== undefined && panelMarkedPaths(sections, [last], renderers, variantAt, draws).length > 0 ? last : null;
  const marks: PanelMarks = { selected: shown, lead: shown.at(-1) ?? null, asked, ...(props.markHidden ? { hidden: scope.hidden } : {}) };
  // Rows report the paths they carry, so a press is checked against the marks as rows, not as given.
  const rowSelection = useSelectedRow(shown, marks.lead ?? null, props.onMark);

  if (nodes.length === 0) {
    return <div className={[s.root, className].filter(Boolean).join(' ')}>{emptyState}</div>;
  }



  return (
    <PrefsSource source={cells.source}>
    <PanelMarksContext.Provider value={marks}>
    <div className={[s.root, className].filter(Boolean).join(' ')} {...rowSelection}>
      <header className={s.header}>
        {nodes.length === 1 ? (
          <span className={s.kind}>{kindLabel(kinds[0])}</span>
        ) : (
          <>
            <span className={s.kind}>{nodes.length} selected</span>
            <span className={s.breakdown}>{kindBreakdown(kinds)}</span>
          </>
        )}
      </header>
      {holdScope(locked ? { ...props, readOnly: true, readOnlyReason: props.readOnlyReason ?? LOCKED } : props, panelSections(sections, cells, marks))}
    </div>
    </PanelMarksContext.Provider>
    </PrefsSource>
  );
}
