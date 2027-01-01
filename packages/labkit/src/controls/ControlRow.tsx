import {
  type PrefAction,
  type PrefActions,
  type PrefAlias,
  type PrefAliasTargets,
  type PrefGroup,
  type PrefLeaf,
  type PrefSection,
  prefAliasName,
  prefIsCompound,
} from '@weasel-js/prefs';
import {
  ActionLeaf,
  ActionsLeaf,
  PrefWords,
  prefDrawsActionRow,
  prefDrawsNoControl,
  withRowControl,
} from '@weasel-js/ui/components/Prefs';
import {
  BareRow,
  PropertyControl,
  type PropertyControlProps,
  PropertyField,
  PropertyRow,
  type PropertyRowLayout,
  PropertySpan,
  RowScope,
  type RowScopeProps,
} from '@weasel-js/ui/components/Properties';
import type { ReactNode } from 'react';
import { boundAction } from '../config/boundAction';
import { drawsOwn, entryAt, schemaEditorAt } from '../config/drawsOwn';
import { configValueAt } from '../config/path';
import type { LeafRenderer, ResolvedConfig } from '../config/types';
import { aliasTargetsOf, isRowActive } from '../config/visible';
import { CompoundRow } from './CompoundRow';
import { CurveRow } from './CurveRow';
import { type ControlPack, spansGrid } from './controlPack';
import { FieldChoicesFrom } from './fieldChoices';
import { labField, siblingsAt, useLabFieldSetting } from './fields';
import { inDialog, summarizeLeaf } from './inDialog';
import { type LabConfigInput, labReader, labRowContext } from './labSource';
import { useRowAuto } from './rowAuto';
import { UnwiredRow } from './rows';

export interface ControlRowProps<TC extends Record<string, unknown>> {
  path: string;
  leaf: PrefLeaf;
  resolved: ResolvedConfig;
  config: TC;
  /** `config` with every auto path resolved -- what the instrument reads. */
  shown: TC;
  setConfig: (path: string, value: unknown) => void;
  /** Writes several values as one step, for a reset that reaches more than one path. */
  setConfigs?: LabConfigInput['setConfigs'];
  /** The writer an action's run is told. Default: `setConfig`. */
  actionConfig?: (path: string, value: unknown) => void;
  /** Where the values an edit passes through go, a typed number's keystrokes or a slider's drag, while
   *  `setConfig` hears the one it settles on. Without it a typed field writes only that settled value. */
  draftConfig?: (path: string, value: unknown) => void;
  /** Puts back what an edit's drafts at a path wrote over, run when the edit ends in a cancel. */
  cancelDraft?: (path: string) => void;
  /** What is wrong with the row's value, shown under it. */
  error?: ReactNode;
  renderers?: Record<string, LeafRenderer>;
  pack: ControlPack;
  layout?: PropertyRowLayout;
  auto?: ReadonlySet<string>;
  /** Hands a row to its resolver or takes it back. Without it no row can go
   *  auto, and its label is only a label. */
  setRowAuto?: (path: string, next: boolean, value: unknown) => void;
  /** The row takes no input: its `enableIf`, or that of a group above it, does not hold. */
  disabled?: boolean;
  /** Paths whose rows are marked as changed. */
  changed?: ReadonlySet<string>;
  /** The schema an alias points into, where that is not `resolved`'s: the row is drawn as the leaf of it at the
   *  alias's path, and reads and writes `config` there. A condition inside the row's leaf may read its settings. */
  over?: PrefGroup | PrefSection;
}

/** One leaf's row, as the panel draws it. Shared with `ControlMatrix`, whose
 *  popover edits one cell with exactly this row. An alias with no editor of its
 *  own draws the row of the leaf it shows, at that leaf's path, as a row of that
 *  leaf would be drawn: its value, its auto state and whatever renders it are
 *  all the target's. */
export function ControlRow<TC extends Record<string, unknown>>(props: ControlRowProps<TC>) {
  const { leaf, resolved, renderers } = props;
  if (leaf.kind !== 'alias' || drawsOwn(resolved, renderers, props.path, leaf))
    return <TargetRow {...props} />;
  const alias = leaf as PrefAlias;
  // Where the row is given no schema to point into, its aliases point where the panel's do: the schema's own `over`.
  const over = props.over ?? resolved.over;
  const targets = aliasTargetsOf(resolved, props.shown, over);
  const target = targets.shown(alias);
  if (target) {
    const external = over !== undefined && over !== resolved.group;
    const row = (
      <TargetRow
        key={`${external ? 'over' : 'local'}:${target.path}`}
        {...props}
        {...target}
        over={over}
        inside={over && targets}
      />
    );
    // A `field` leaf there names a setting of the schema it lives in, not of the panel's.
    return over ? <FieldChoicesFrom schema={over}>{row}</FieldChoicesFrom> : row;
  }
  // An alias of nothing is a wiring fault, shown where it sits and not dropped from the panel.
  return (
    <PropertyRow label={prefAliasName(alias)} description={alias.description} layout={props.layout}>
      <span>(alias: no control at {alias.of === '' ? 'an empty path' : alias.of})</span>
    </PropertyRow>
  );
}

/** Whether the action at `path` is drawn pressed: asked of the schema an alias points into, where it is not the
 *  panel's own. */
const activeAt = (
  resolved: ResolvedConfig,
  path: string,
  config: Record<string, unknown>,
  over: PrefGroup | PrefSection | undefined,
  inside: PrefAliasTargets | undefined,
): boolean => (inside ? inside.activeAt(path) : isRowActive(resolved, path, config, over));

/** The row of a leaf as drawn at `path`: words, a run of actions, or `LeafRow`, unless something draws it itself. */
function TargetRow<TC extends Record<string, unknown>>(
  props: ControlRowProps<TC> & { inside?: PrefAliasTargets },
) {
  const { leaf, resolved, renderers } = props;
  const custom = drawsOwn(
    resolved,
    renderers,
    props.path,
    leaf,
    props.over !== resolved.group && props.inside !== undefined,
  );
  if (prefDrawsNoControl(leaf) && !custom) {
    return (
      <PropertySpan className="lk-control-words">
        <PrefWords pref={leaf} />
      </PropertySpan>
    );
  }
  if (prefDrawsActionRow(leaf) && !custom) {
    // An action's button reads its own label, so it takes the row's whole width with none beside it.
    const setConfig = props.actionConfig ?? props.setConfig;
    const action = boundAction(leaf, { config: props.config, setConfig, read: labReader(props) });
    return (
      <PropertySpan className="lk-control-actions">
        {leaf.kind === 'actions' ? (
          <ActionsLeaf
            leaf={leaf as PrefActions}
            path={props.path}
            disabled={props.disabled}
            form="row"
          />
        ) : (
          <ActionLeaf
            leaf={action as PrefAction}
            path={props.path}
            form="row"
            disabled={props.disabled}
            active={activeAt(resolved, props.path, props.shown, props.over, props.inside)}
          />
        )}
      </PropertySpan>
    );
  }
  return <LeafRow {...props} />;
}

/** What draws the row at `path` in place of the built-in. Most specific wins, and within a tier the lab's entry
 *  beats the instrument's: controls[path] -> node .render/.dialog -> controls[kind]. */
function customRow(
  resolved: ResolvedConfig,
  renderers: Record<string, LeafRenderer> | undefined,
  path: string,
  leaf: PrefLeaf,
  external: boolean,
): LeafRenderer | undefined {
  const dialog = schemaEditorAt(resolved.dialogs, path, external);
  return (
    entryAt(renderers, path) ??
    schemaEditorAt(resolved.renderers, path, external) ??
    (dialog ? inDialog(dialog.body, dialog) : undefined) ??
    entryAt(renderers, leaf.kind)
  );
}

/** `leaf` with no `auto`, for a renderer that reads it to decide whether to offer the toggle. */
const withoutAuto = (leaf: PrefLeaf): PrefLeaf => {
  const { auto: _auto, ...rest } = leaf;
  return rest as PrefLeaf;
};

const spanned = (row: ReactNode): ReactNode =>
  row === null || row === undefined || row === false ? null : (
    <PropertySpan className="lk-control-custom">{row}</PropertySpan>
  );

/** An action leaf's row: an icon alone, which the row's label names. Not a `<label>`: that would hand a click on
 *  its text to the button. */
function ActionRow({
  path,
  leaf,
  resolved,
  config,
  shown,
  actionConfig,
  read,
  layout,
  disabled,
  error,
  over,
  inside,
  label,
  description,
}: Pick<
  ControlRowProps<Record<string, unknown>>,
  'path' | 'leaf' | 'resolved' | 'config' | 'shown' | 'layout' | 'error' | 'over'
> & {
  actionConfig: (path: string, value: unknown) => void;
  /** What the action reads: the value at a path as the panel shows it. */
  read: (path: string) => unknown;
  disabled: boolean;
  label: string;
  description: string | undefined;
  inside: PrefAliasTargets | undefined;
}) {
  return (
    <RowScope error={error}>
      <PropertyRow
        group
        label={label}
        description={description}
        layout={layout}
        disabled={disabled}
        disabledReason={leaf.disabledReason}
      >
        <ActionLeaf
          leaf={boundAction(leaf, { config, setConfig: actionConfig, read }) as PrefAction}
          path={path}
          form="row"
          disabled={disabled}
          active={activeAt(resolved, path, shown, over, inside)}
        />
      </PropertyRow>
    </RowScope>
  );
}

function LeafRow<TC extends Record<string, unknown>>({
  path,
  leaf,
  resolved,
  config,
  shown,
  setConfig,
  setConfigs,
  actionConfig = setConfig,
  draftConfig,
  cancelDraft,
  error,
  renderers,
  pack,
  layout,
  auto,
  setRowAuto,
  disabled = false,
  over,
  inside,
  changed: changedPaths,
}: ControlRowProps<TC> & { inside?: PrefAliasTargets }) {
  const write = (value: unknown): void => setConfig(path, value);
  const draft = draftConfig && ((value: unknown): void => draftConfig(path, value));
  const cancel = cancelDraft && ((): void => cancelDraft(path));
  const setting = useLabFieldSetting(leaf);
  const at = { path, leaf, resolved, config, shown, auto, over };
  const panelRead = labReader({ resolved, config, shown, auto, setRowAuto, over });
  const rowAuto = useRowAuto({ ...at, setRowAuto, setConfig, setConfigs });
  const { value, setAuto, readout: autoReadout, props: autoProps } = rowAuto;

  const changed = changedPaths?.has(path) === true;
  const custom = customRow(
    resolved,
    renderers,
    path,
    leaf,
    over !== resolved.group && inside !== undefined,
  );
  // The grid cannot see what a custom row draws, so the row takes the whole width rather than half a pair.
  if (custom) {
    // A renderer drawing its own row reads `pref.auto` to decide whether to offer the toggle.
    const offered = autoProps.onAutoChange !== undefined;
    const bound = boundAction(leaf, { config, setConfig: actionConfig, read: panelRead });
    return spanned(
      custom(
        labRowContext(
          { ...at, setConfig, draftConfig, cancelDraft, setRowAuto },
          path,
          offered ? bound : withoutAuto(bound),
          { value, changed, draft, error, disabled, fields: setting.fields },
          offered ? setAuto : undefined,
        ),
      ),
    );
  }

  const { name: label, description } = leaf;
  const row = { label, description, layout, readout: autoReadout };
  const state = { changed, error, ...autoProps };

  if (leaf.kind === 'action')
    return (
      <ActionRow
        {...{ path, leaf, resolved, config, shown, actionConfig, layout, disabled, error, over }}
        read={panelRead}
        inside={inside}
        label={label}
        description={description}
      />
    );

  // Too much for a row, so the row opens it in a dialog.
  if (prefIsCompound(leaf)) {
    const summary = summarizeLeaf(leaf, value);
    const dialog = {
      label,
      summary,
      readout: autoReadout,
      layout,
      description,
      disabled,
      disabledReason: leaf.disabledReason,
    };
    return (
      <RowScope {...state}>
        <CompoundRow
          dialog={dialog}
          control={{
            path,
            leaf,
            resolved,
            // Its conditions read the values in effect, an auto sibling's resolved one, as the panel's rows do.
            config: shown,
            renderers,
            over,
            external: inside !== undefined,
          }}
          value={value}
          setValue={write}
        />
      </RowScope>
    );
  }

  if (leaf.kind === 'curve')
    return (
      <RowScope {...state}>
        <CurveRow
          leaf={leaf}
          value={value}
          write={write}
          draft={draft}
          cancel={cancel}
          disabled={disabled}
          row={row}
        />
      </RowScope>
    );

  const read = (p: string): unknown => configValueAt(shown, p);
  const siblings = siblingsAt(rowAuto.isAutoRow ? shown : config, path);
  const field = labField(leaf, {
    ...setting,
    value,
    siblings,
    write,
    disabled,
    draft,
    cancel,
    read,
  });
  if (field === null)
    return <UnwiredRow label={label} kind={leaf.kind} description={description} />;
  return <FieldRow field={field} block={leaf.block === true} pack={pack} row={row} state={state} />;
}

/** A built-in leaf's row: its field under its label, or for a `block` leaf its control alone across the row, named
 *  by the leaf. */
export function FieldRow({
  field,
  block,
  pack,
  row,
  state,
}: {
  field: PropertyControlProps;
  block: boolean;
  pack: ControlPack;
  row: {
    label: string;
    description: string | undefined;
    layout: PropertyRowLayout | undefined;
    readout: ReactNode;
  };
  state: Omit<RowScopeProps, 'children'>;
}) {
  if (block)
    return spanned(
      <RowScope {...state}>
        <BareRow error={state.error}>
          <PropertyControl {...field} name={row.label} />
        </BareRow>
      </RowScope>,
    );
  switch (field.kind) {
    case 'string':
    case 'number':
    case 'enum':
      return (
        <RowScope {...state}>
          <PropertyField {...field} {...row} span={spansGrid(field, pack)} />
        </RowScope>
      );
    default:
      return (
        <RowScope {...state}>
          <PropertyField {...withRowControl(field, 'lab')} {...row} />
        </RowScope>
      );
  }
}
