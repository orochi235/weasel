import { isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { applyPrefConditions, createAliasTargets, prefJudge, prefReader, visiblePrefSubtree, type PrefEntry, type PrefGroup, type PrefSection } from '@weasel-js/prefs';
import { Input } from '../../Input';
import { MotifFrame } from '../../MotifFrame';
import { withDrop, type PrefDrop } from '../drag/drop';
import { entryApplier } from '../entries/entry';
import { FORM_FRAMES, headingInline } from '../frames';
import { groupHeading } from '../pane/groupHeading';
import { offAttrs } from '../pane/offTitle';
import { useDropMotion } from '../drag/dropMotion';
import { formAttrs, useDropFrame } from '../drag/dropTarget';
import { HiddenBadge, marksHidden, type MarkHiddenProps } from '../schemaReads/hidden';
import { NoMatches } from '../pane/NoMatches';
import { filterPrefRoot, prefFieldChoices, type PrefFieldChoice } from '../schemaReads/schema';
import { heldRenderers } from '../leafDrawing/heldRenderers';
import type { LeafRenderer, WalkCtx } from '../row/PrefsRow';
import { useValuesSource } from '../../PrefsSource/hooks';
import { PrefsSource } from '../../PrefsSource/PrefsSource';
import { paneChildren } from '../pane/PrefsPane';
import { BarRootLayout } from './BarRootLayout';
import type { BarOrientation } from '../../Bar/Bar';
import { RailLayout } from '../pane/RailLayout';
import { selectionAttrs, shownPath, useSelectedRow, type PrefSelectHow, type SelectionRoot } from '../schemaReads/selection';
import { useSplitRows, type PrefSplitProps } from '../split/splitRows';
import { useParamsPolicy } from './useParamsPolicy';
import type { PrefPlaceProps } from './useFormNotes';
import { useNotedRoot } from '../row/useNotedRoot';
import { useFormPlace } from './useFormPlace';
import { FormFocus } from './FormFocus';
import { type EditsWrittenTo, EditTargetScope } from '../../../editTarget';
import { warnUnmatchedRenderers } from '../leafDrawing/unmatchedRenderers';
import s from '../Prefs.module.css';
import { holdScope, useControlAccess, type HoldProps } from '../../Disabled';

import { useHeldCallbacks } from '../../Disabled/heldCallbacks';

export type { LeafRenderer, LeafContext } from '../row/PrefsRow';

/** How a {@link PrefsForm} lays its groups out. */
export type PrefsLayout = 'columns' | 'rail' | 'list';

export function usesPrefsRail(schema: PrefGroup, layout: PrefsLayout | undefined): boolean {
  return layout === 'rail' && schema.as !== 'bar';
}

/** Props for {@link PrefsForm}. */
export interface PrefsFormProps extends MarkHiddenProps, PrefSplitProps, PrefPlaceProps, HoldProps {
  /** Root of the schema tree. A root drawn `as: 'bar'` is the form: one bar,
   *  whatever `layout` says. */
  schema: PrefGroup;
  /** Nested value tree (shape mirrors the schema). Sparse is fine —
   *  missing leaves fall back to their schema `default`. */
  values?: unknown;
  /** Change callback with the leaf's dotted path. Values apply live;
   *  there is no dirty/commit state. Apply or refuse a debounced text write before the next render. */
  onChange: (path: string, value: unknown) => void;
  /**
   * Per-kind renderers for app-defined kinds. Entries also override the
   * built-in kinds when keys collide, and a key that is a leaf's path overrides that leaf alone.
   * An alias is drawn by the renderer for its own path, else for its target's path, else for its target's kind; an
   * alias of nothing goes to the renderer for its own path, given the alias leaf.
   * A key matching no path or kind in the schema warns in development. A renderer owns the control cell
   * (the label/tooltip row chrome stays with the form, unless the leaf
   * sets `block`); returning `null` collapses the row entirely. Unknown
   * kinds with no renderer show a labeled placeholder instead of
   * crashing.
   */
  renderers?: Record<string, LeafRenderer>;
  /** Reveal `hidden` leaves (dev tooling). Default false. */
  showHidden?: boolean;
  /**
   * `'columns'` (the default) wraps each top-level group into its own panel
   * column. `'rail'` puts a navigation rail beside one page of settings at a
   * time: each top-level group is a page, a group nested in one is a section
   * drawn on that page with no rail entry, and a nested group set `as: 'page'`
   * opens a page of its own — what a dialog-sized surface wants, since columns
   * overflow sideways once there are more than two. `'list'` sets the root's
   * children down one column with no panel around them, nested groups as
   * sub-panels — for a form that is already the whole of a pane.
   */
  layout?: PrefsLayout;
  /** Which way a root drawn `as: 'bar'` runs. Default `'horizontal'`. */
  orientation?: BarOrientation;
  /** Show a filter field that narrows the form to matching leaves. */
  filterable?: boolean;
  /** Rail and list layouts: how many rows the pane sets side by side. At 2 a block leaf,
   *  an object leaf, or a leaf whose value is a list spans both, and a group runs the full width. Default 1. */
  rowsAcross?: 1 | 2;
  /** Rail layout: put a handle between the rail and the pane that drags the
   *  rail wider or narrower, up to the widest the form has room for. It starts at
   *  `railWidth`, else at `--wzl-prefs-rail-width`, 176px by default. */
  resizableRail?: boolean;
  /** Rail layout: the rail's width in pixels, as its owner keeps it. A new value replaces what a drag left. */
  railWidth?: number;
  /** Rail layout: the width a drag of the rail's handle settles on, once per drag, for the owner to keep. */
  onRailWidthChange?: (width: number) => void;
  /** Rail layout: path of the open page, a top-level group's or that of a group nested as `as: 'page'`.
   *  Controlled. */
  section?: string;
  /** Rail layout: path of the page open before the reader picks one.
   *  Defaults to the first in the schema. */
  defaultSection?: string;
  onSectionChange?: (path: string) => void;
  /**
   * Rail layout: each entry folds its nested entries away, shut until the
   * open group is it or one under it. Default false.
   */
  foldable?: boolean;
  /** Dotted paths whose leaves are auto now, unpinned (a store's `auto()`): each still draws its control,
   *  dimmed, showing the value in `values` — pass it already resolved, as `prefAutoValue` reads it. Editing
   *  it calls `onChange` as usual, which is the owner's cue to pin it. */
  auto?: ReadonlySet<string>;
  /** Dotted paths whose values stand for several that disagree: a leaf's, or a
   *  field's inside an `object` or a `union` leaf (`appearance.stroke.width`).
   *  Each draws its control in its mixed state, with no value; a list or a map
   *  draws the word `Mixed` in place of its editor. Editing one calls `onChange`
   *  as usual, which is the owner's cue to write them all. While an object
   *  leaf's path or any under it is named, each of its fields is written at the
   *  field's own path and not as the whole object, so the owner keeps every
   *  value's other fields. */
  mixed?: ReadonlySet<string>;
  /** Given, a leaf's label toggles whether it is auto: `next` true unpins it,
   *  false pins it at the value it shows (a store's `setAuto`). Only a leaf whose schema declares `auto`
   *  gets the toggle; one `canInherit` refuses keeps a plain label too. */
  onAutoChange?: (path: string, next: boolean) => void;
  /** Puts the leaf or the group at `path` back as its schema says (`prefResets`): a store's `reset`. Every row
   *  offers a reset while its leaf is not as a reset leaves it, and so does the heading of a group that says
   *  `resettable`. Unset, the form resets leaf by leaf: `onAutoChange(path, true)` for a leaf that starts auto
   *  where the form keeps its auto state, else `onChange` with its default, after `onAutoChange(path, false)` for
   *  one that is auto now. */
  onReset?: (path: string) => void;
  /** What `onChange` writes to, a store: text still waiting in a field is written before another is given, and before it
   *  says a layer of it is given other storage, so it lands where it was typed. `usePrefsState`'s `form` has it. */
  writesTo?: EditsWrittenTo;
  /** Whether the leaf at `path` already is as a reset leaves it, where the owner holds more than `values` shows: a
   *  store's value under a selection not shown (`store.isAtReset`). Default: the value shown is its default, or it
   *  is auto as it starts. */
  isAtReset?: (path: string) => boolean;
  /** Which of the leaves that declare `auto` get a label toggle. Default: all of them, once `onAutoChange`
   *  is given. */
  canInherit?: (path: string) => boolean;
  /** The fields a `field` leaf may name. Default: this schema's own — a form
   *  that edits another schema passes that one's. */
  fields?: readonly PrefFieldChoice[];
  /** The schema this one's `alias` leaves point into. Default: this schema itself. A form drawn from a schema of
   *  aliases into another passes that other: each alias row is drawn as the leaf of it at the alias's path, reads
   *  and writes `values` at that path, and is hidden and disabled by that leaf's conditions as well as its own.
   *  Those conditions read `values`, and that schema's defaults where `values` holds nothing. A condition of this
   *  schema's own may read a setting of that one too: a path no leaf here holds is read there, with that leaf's
   *  default and as its control shows it. */
  over?: PrefGroup | PrefSection;
  /** Small text after an inherited leaf's label, e.g. `() => 'from Defaults'`.
   *  Default: none. */
  inheritHint?: (path: string) => string | undefined;
  /** Dotted paths of the leaves and groups to mark. Each time the last one
   *  changes the form brings it into view, and a rail opens the group that
   *  holds it. The empty path marks the page of the root's own settings, where a rail has one.
   *  A path the form does not draw marks nothing. */
  selected?: readonly string[];
  /** The reader pressed or focused into a leaf's row, a group, or a group's
   *  entry in a rail. The empty path is the root, from the rail entry for its
   *  own leaves. `how.toggle` is true when Cmd (Ctrl off Apple platforms) was held. A press on
   *  one of several selected rows is reported on its click, so a drag can
   *  carry them all. */
  onSelect?: (path: string, how: PrefSelectHow) => void;
  /** Paths of the leaves whose rows are marked as changed, their labels in the accent color (`PropertyRow`'s `changed`): what differs
   *  from a default, or from what was last saved. What counts as changed is the caller's to say. An alias row is marked when the leaf
   *  it shows is named. */
  changed?: ReadonlySet<string>;
  /** What is wrong with a leaf's value, by its dotted path: each is shown under the leaf's row as an alert, and
   *  the row is marked invalid (`PropertyRow`'s `error`). What counts as wrong is the caller's to say. */
  errors?: ReadonlyMap<string, ReactNode>;
  /** Dotted paths of the leaves, groups and fields to draw disabled, beside what the schema's own `enableIf`s
   *  disable: for a caller that judged the conditions itself, against values `values` does not hold the way the
   *  schema's paths name them (labkit's `sectionTree`). Named as `applyPrefConditions` names what it disables, so a
   *  group's path dims only its name, and a field's (`stroke.width`) disables that field. Disable the whole form
   *  with `disabled`. */
  disabledPaths?: ReadonlySet<string>;
  /** A drag over the form. The form lays out as it would after the drop,
   *  with the dragged nodes drawn where they would land: `prefDropTargetAt`
   *  finds where that is from a pointer position. */
  drop?: PrefDrop | null;
  /** Draw groups that hold no leaves, which the form otherwise leaves out —
   *  for an editor, where an empty group is somewhere to drop into. */
  showEmpty?: boolean;
  className?: string;
}

const NO_SELECTION: readonly string[] = [];

/**
 * Schema-driven preferences form. Leaves render as label + control rows;
 * how the groups around them are arranged is `layout`'s to say — columns of
 * panels, or a navigation rail beside one group at a time.
 *
 * Storage-agnostic: pair with `PrefsDialog` for the modal composition, and
 * persist however the app likes via `onChange`. `disabled` and `readOnly` hold every control in it.
 */
export function PrefsForm(props: PrefsFormProps) {
  return holdScope(props, <PrefsFormBody {...props} />);
}

function PrefsFormBody(props: PrefsFormProps) {
  const {
    schema,
    values,
    showHidden = false,
    layout = 'columns',
    filterable = false,
    auto,
    inheritHint,
    markHidden = false,
    className,
  } = props;
  const access = useControlAccess();
  const { onChange, onAutoChange, onReset, onChangeAt } = useHeldCallbacks(access)({
    onChange: props.onChange, onAutoChange: props.onAutoChange, onReset: props.onReset, onChangeAt: props.onChangeAt,
  });
  const held = access.state !== 'enabled';
  const readOnly = access.state === 'readOnly';
  const isScoped = props.scope !== undefined;
  const renderers = useMemo(() => heldRenderers(props.renderers, held, isScoped, readOnly), [held, isScoped, readOnly, props.renderers]);
  const [query, setQuery] = useState('');
  const filterInput = useRef<HTMLInputElement>(null);
  const clearFilter = () => {
    setQuery('');
    filterInput.current?.focus();
  };
  // With no field to clear it in, a query left behind would hold the form filtered.
  if (!filterable && query !== '') setQuery('');
  // The whole schema, as for `fields`: an alias may show a leaf the filter or `showHidden` left out.
  const place = useFormPlace(props);
  const { over, judged, canInherit } = place;
  useEffect(() => warnUnmatchedRenderers(props.renderers, schema, props.over), [props.renderers, schema, props.over]);
  // Conditions read the whole of what was given: a leaf the scope leaves out still answers.
  const lookedIn = props.over ?? schema;
  const targetDisabled = lookedIn === schema ? props.disabledPaths : undefined;
  const targets = useMemo(() => {
    const target = createAliasTargets(over, (entry) => prefJudge(lookedIn, prefReader(lookedIn, judged), entry), { showHidden, markHidden });
    return targetDisabled?.size ? { ...target, disabledAt: (path: string) => targetDisabled.has(path) || target.disabledAt(path) } : target;
  }, [over, lookedIn, judged, showHidden, markHidden, targetDisabled]);
  const keepEmpty = props.showEmpty === true;
  // Apart from the conditions, which a new `values` object asks again: what they hand back is this tree itself
  // while they drop nothing, and a drop in flight restarts whenever the tree it is drawn in is a new one.
  const visible = useMemo(() => visiblePrefSubtree(place.schema, showHidden, keepEmpty), [place.schema, showHidden, keepEmpty]);
  // The same whatever the scope leaves out, so a row keeps its place from one to the next.
  const whole = useMemo(() => (place.schema === schema ? visible : visiblePrefSubtree(schema, showHidden, keepEmpty)), [place.schema, schema, visible, showHidden, keepEmpty]);
  // The form's own conditions, each asked for one entry of a list or a map where it is given one.
  const judge = useMemo(() => {
    const read = prefReader(schema, judged, props.over);
    return (entry?: PrefEntry) => prefJudge(schema, read, entry, props.over);
  }, [schema, judged, props.over]);
  const applied = useMemo(
    () => (visible === null ? null : applyPrefConditions(visible, judge(), { keepEmpty, keepHidden: markHidden, aliasOver: over, aliasHolds: targets.holds })),
    [visible, judge, keepEmpty, markHidden, over, targets],
  );
  const entryAt = useMemo(() => entryApplier(judge, markHidden, { aliasOver: over, aliasHolds: targets.holds }), [judge, markHidden, over, targets]);
  const given = props.disabledPaths;
  const disabled = useMemo(() => {
    const own = applied?.disabled;
    if (!given || given.size === 0) return own;
    return own && own.size > 0 ? new Set([...own, ...given]) : given;
  }, [applied, given]);
  const conditioned = applied?.shown ?? null;
  const root = useMemo(
    () => (conditioned === null ? null : filterPrefRoot(conditioned, query, over)),
    [conditioned, query, over],
  );

  // Every field of the whole schema, not only the visible ones: a reference may name a hidden field.
  const own = useMemo(() => prefFieldChoices(schema), [schema]);
  const fields = props.fields ?? own;
  const selected = props.selected ?? NO_SELECTION;
  // A selection the filter hides clears the filter, so the row selected comes into view.
  const railed = usesPrefsRail(schema, layout);
  const selectedKey = JSON.stringify(selected);
  const [revealed, setRevealed] = useState(selectedKey);
  if (revealed !== selectedKey) {
    setRevealed(selectedKey);
    if (query !== '' && selected.some((p) => shownPath(root, p, railed) === null && shownPath(conditioned, p, railed) !== null)) setQuery('');
  }
  const shown = useMemo(
    () => selected.map((p) => shownPath(root, p, railed)).filter((p): p is string => p !== null),
    [root, selected, railed],
  );
  const lead = shown.at(-1) ?? null;
  const selection = useSelectedRow(shown, lead, props.onSelect);
  const split = useSplitRows({ ...props, onChangeAt }, schema, props.over, judged, place.on);
  const { notes, root: rootProps, focus, leftFrom } = useNotedRoot(props, selection);
  const { settles, textWaitMs } = useParamsPolicy('form');
  const stateAt = useMemo(
    () => (path: string) => ({ enabled: disabled?.has(path) !== true, shown: applied?.hidden.has(path) !== true, active: applied?.active.has(path) ?? false }),
    [disabled, applied],
  );
  const source = useValuesSource(place.schema, values, onChange, { auto, onAutoChange, canAuto: canInherit, mixed: props.mixed, onReset, over, stateAt, isAtReset: props.isAtReset });
  const ctx: WalkCtx = { source, values, onChange, renderers, auto, mixed: props.mixed, onAutoChange, onReset, canInherit, inheritHint, fields, targets, unconditioned: whole ?? undefined, changed: props.changed, errors: props.errors, selected: shown, lead, disabled, heldOff: applied?.disabled, active: applied?.active, hidden: markHidden ? applied?.hidden : undefined, showHidden, keepEmpty, entryAt, droppable: props.drop !== undefined, split, notes, settles, textWaitMs };
  const field = filterable ? <FilterField name={schema.name} query={query} onChange={setQuery} inputRef={filterInput} /> : null;

  const noMatches = <NoMatches query={query} onClear={clearFilter} />;
  // By the schema, not the filtered root, so a filter matching nothing keeps the layout and its field.
  const body = schema.as === 'bar' ? (
    <BarRootLayout root={root} ctx={ctx} drop={props.drop} selection={rootProps} orientation={props.orientation}
      filterField={field} noMatches={noMatches} className={className} />
  ) : railed ? (
    <RailLayout
      {...props}
      root={root}
      ctx={ctx}
      query={query}
      selection={rootProps}
      filterField={field}
      onClearFilter={clearFilter}
    />
  ) : (
    <FlatLayout root={root} ctx={ctx} drop={props.drop} list={layout === 'list'} across={layout === 'list' && props.rowsAcross === 2}
      selection={rootProps} className={className}
      filterField={field} noMatches={noMatches} />
  );
  return (
    <PrefsSource source={source}>
      <EditTargetScope target={place.target} writesTo={props.writesTo}>
        <FormFocus ref={focus} root={selection.ref} keeps={notes !== undefined} target={place.target} leftFrom={leftFrom}>{body}</FormFocus>
      </EditTargetScope>
    </PrefsSource>
  );
}

function FilterField({ name, query, onChange, inputRef }: {
  name: string;
  query: string;
  onChange: (query: string) => void;
  inputRef: React.Ref<HTMLInputElement>;
}) {
  return (
    <div className={s.filter}>
      <Input ref={inputRef} value={query} onChange={onChange} aria-label={`Filter ${name}`} placeholder="Filter settings" />
    </div>
  );
}

/** The columns and list layouts: every group drawn at once, a column each or one under another. */
function FlatLayout(props: {
  root: PrefGroup | null;
  /** Everything the rows read but the drop, which the layout settles. */
  ctx: WalkCtx;
  drop?: PrefDrop | null;
  list: boolean;
  /** The list layout's `rowsAcross={2}`. */
  across: boolean;
  selection: SelectionRoot;
  filterField: ReactNode;
  noMatches: ReactNode;
  className?: string;
}) {
  const { root, list, selection } = props;
  const drop = useDropFrame(selection.ref, props.drop, root, '');
  useDropMotion(selection.ref, props.drop !== undefined, drop, root, '');
  const drawn = useMemo(() => (root !== null && drop ? withDrop(root, drop) : root), [root, drop]);
  const ctx: WalkCtx = { ...props.ctx, drop };
  const depth = list ? 1 : 0;
  const children = drawn === null ? [] : paneChildren(ctx, Object.entries(drawn.children), '', depth, (key, child, path) => (
    <GroupBody key={key} ctx={ctx} group={child} path={path} depth={depth} />
  ));
  return (
    <div className={[s.columnsLayout, props.className].filter(Boolean).join(' ')} data-across={props.across ? 2 : undefined}
      {...formAttrs(drop, props.drop != null)} {...selection}>
      {props.filterField}
      {drawn === null ? props.noMatches : list ? (
        <div className={s.rows}>{children}</div>
      ) : (
        // A column per top-level child; a run of tabs shares one.
        <div className={s.columns} data-pref-scroll="">
          {children.map((child, i) => <div key={columnKey(child, i)} className={s.column}>{child}</div>)}
        </div>
      )}
    </div>
  );
}

/** A column's key: its child's, so a column appearing before another does not remount it. */
const columnKey = (child: ReactNode, i: number): string | number =>
  (isValidElement(child) && child.key !== null ? child.key : i);

function GroupBody({ ctx, group, path, depth }: {
  ctx: WalkCtx;
  group: PrefGroup;
  path: string;
  depth: number;
}) {
  const marked = marksHidden(ctx.hidden, path);
  const head = groupHeading(ctx, group, path);
  const named = group.name !== '';
  return (
    <MotifFrame
      kind={depth === 0 ? 'group' : 'subpanel'}
      motif={group.motif}
      fallback={depth === 0 ? FORM_FRAMES.column : FORM_FRAMES.nested}
      // The title dims and the frame keeps `data-disabled`, but no `disabled`: its scope would disable a switch row in the body. Each row disables itself.
      title={named ? head.name : undefined}
      inline={named ? headingInline(marked, head.control) : undefined}
      note={group.description || undefined}
      level={3}
      className={depth === 0 ? s.panel : s.subpanel}
      attrs={{ ...selectionAttrs(path, ctx), ...offAttrs(head.off) }}
    >
      {!named && marked && <HiddenBadge lead />}
      {!named && head.control && <div className={s.tabReset}>{head.control}</div>}
      <div className={s.rows}>
        {paneChildren(ctx, head.entries, path, depth + 1, (key, child, childPath) => (
          <GroupBody key={key} ctx={ctx} group={child} path={childPath} depth={depth + 1} />
        ))}
      </div>
    </MotifFrame>
  );
}

