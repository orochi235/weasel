import { prefOverridesLookup } from '@weasel-js/prefs-kernel/internal';
import type { ReactNode } from 'react';
import { isPrefScope, prefScopeOptionValue, type PrefLeaf, type PrefScope } from '@weasel-js/prefs';
import { Badge } from '../../Badge';
import { Disclosure } from '../../Disclosure';
import { leafRowHolds } from '../row/leafRowChrome';
import { PropertyRow } from '../../Properties/row/PropertyRow';
import { fieldWidthOf, type RowWidth } from '../leafDrawing/compound';
import type { LeafContext } from '../row/PrefsRow';
import { freedLeaf, heldLeaf } from '../leafDrawing/readout';
import { scopeOn, splitMember, splitName, splitShape, type SplitCtx, type SplitLevel, type SplitMember, type SplitShape } from './splitRows';
import s from '../Prefs.module.css';
import c from './Split.module.css';

/** What the form draws for one leaf whose value may be split. */
export interface SplitRowState {
  shape: SplitShape;
  /** The value is split and the form can write one member, so the row has a control to draw for each. */
  members: boolean;
  /** The row has something to open to: its members, or a split or a join to offer. */
  opens: boolean;
  open: boolean;
  /** What the control that opens the row is called, and the group it opens to. */
  name: string;
  /** The `id` of the group the row opens to. */
  bodyId: string;
}

/**
 * What the row of `pref` draws for its split value, in a form given something to split with. `own` is the row's
 * path and `from` where its value lives; `aliased` says the leaf is one an alias shows. A value standing for
 * several (`mixed`) has no one scope to draw the members of.
 */
export function splitRowState(
  split: SplitCtx | undefined, pref: PrefLeaf, own: string, from: string, aliased: boolean, mixed: boolean,
): SplitRowState | null {
  if (split === undefined) return null;
  const shape = splitShape(pref, split.scopes?.get(from), (path) => split.selectorAt(path, aliased), split.current, split.othersLabel, split.chainOf, split.on);
  if (shape === null) return null;
  const { levels } = shape;
  const members = shape.scope !== undefined && split.onChangeAt !== undefined && !mixed;
  return { shape, members, opens: members, open: members && split.opened.has(own), name: splitName(pref.name, levels), bodyId: split.bodyId(own) };
}

/** The option each selector of a split value is set to, as marks beside the leaf's name. */
export function SplitMarks({ levels }: { levels: readonly SplitLevel[] }) {
  return levels.map((level) => (
    <span key={level.by} className={c.mark} title={`${level.name}: ${level.current}`}>
      <Badge size="xs" emphasis="high" variant="outline">{level.current}</Badge>
    </span>
  ));
}

/** The marks alone, for a leaf drawn where there is no row to open: a heading's control, a bar's cell. */
export function splitMarks(split: SplitCtx | undefined, ctx: LeafContext, aliased: boolean): ReactNode {
  const state = splitRowState(split, ctx.pref, ctx.path, ctx.path, aliased, true);
  return state && state.shape.levels.length > 0 ? <SplitMarks levels={state.shape.levels} /> : null;
}

/** The control that opens a row whose value may be split: nothing for a row with nothing to open to. */
export function SplitToggle({ state, onToggle }: { state: SplitRowState; onToggle: () => void }) {
  if (!state.opens) return null;
  return <Disclosure className={c.toggle} label={state.name} open={state.open} onOpenChange={onToggle} aria-controls={state.open ? state.bodyId : undefined} />;
}

/**
 * The marks and the toggle on a line of their own, for a leaf with no label line: a `block` leaf, or an action's
 * row. A row with a label line carries the marks in its hint and the toggle after its control, where the button
 * comes after the control the row's `<label>` names. `children`, the row's note, ends the line.
 */
export function SplitHead({ state, onToggle, children }: { state: SplitRowState | null; onToggle: () => void; children?: ReactNode }) {
  return (
    <span className={c.lead}>
      {state && <SplitMarks levels={state.shape.levels} />}
      {state && <SplitToggle state={state} onToggle={onToggle} />}
      {children}
    </span>
  );
}

/** What {@link SplitBody} is given to draw the leaf's own control for each member. */
export interface SplitMemberParts {
  /** Draws the leaf's control from a render context. */
  renderControl: (ctx: LeafContext) => ReactNode;
  /** Whether the control's row is a group and not a `<label>`. */
  isGroup: (ctx: LeafContext) => boolean;
  /** A renderer of the app's own draws the control. */
  custom: boolean;
  /** The room the leaf's control needs. */
  width: RowWidth;
}

/**
 * What a row opens to, under it: a scoped value's values. The values
 * are each option of the outermost selector, holding the leaf's own control over that member, or the next
 * selector's options where the value is split again. In a form on one option of a selector, a member that an edit couldn't stay
 * at is a readout, and any other is edited though the row itself be held.
 */
export function SplitBody({ ctx, state, split, parts }: {
  /** The leaf's own render context: its row's. */
  ctx: LeafContext;
  state: SplitRowState;
  split: SplitCtx;
  parts: SplitMemberParts;
}) {
  const { levels, scope } = state.shape;
  const { onChangeAt, chainOf, on } = split;
  const { pref, path } = ctx;
  const stacked = parts.width !== 'column' || pref.block === true;
  const row = (member: SplitMember, key: string): ReactNode => {
    const leaf = !on?.canEditAt ? pref : on.canEditAt(path, member.at) ? freedLeaf(pref) : heldLeaf(pref);
    const of: LeafContext = {
      ...ctx,
      pref: { ...leaf, name: [pref.name, ...member.labels].join(', ') },
      value: member.value,
      mixed: false,
      each: [member.value],
      mixedAt: undefined,
      setValueAt: undefined,
      auto: false,
      setAuto: () => {},
      reset: undefined,
      setValue: (value) => onChangeAt?.(path, value, member.at),
      update: (fn) => onChangeAt?.(path, fn(member.value), member.at),
    };
    const control = parts.renderControl(of);
    // A renderer that draws nothing collapses its row.
    if (control === null) return null;
    return (
      <PropertyRow
        key={key}
        label={member.labels.at(-1)}
        layout={stacked ? 'block' : 'inline'}
        className={stacked ? `${s.row} ${s.rowStacked}` : s.row}
        group={parts.isGroup(of)}
        disabled={of.disabled}
        holds={leafRowHolds(pref, parts.custom)}
      >
        <span className={parts.width === 'filled' ? `${s.rowControl} ${s.rowControlFilled}` : s.rowControl} data-field={fieldWidthOf(pref, parts.custom)}>{control}</span>
      </PropertyRow>
    );
  };
  const overridesOf = prefOverridesLookup(pref);
  /** The rows under `here`, the part of `held` that `outer` names. */
  const under = (held: PrefScope, here: unknown, depth: number, outer: SplitMember | undefined): ReactNode[] =>
    levels[depth]!.options.map((option) => {
      const member = splitMember(held, outer, levels[depth]!, option, pref.default, overridesOf, chainOf, on);
      const inner = isPrefScope(here) && here.$by === levels[depth]!.by ? prefScopeOptionValue(here, option.value, undefined, overridesOf, chainOf) : here;
      // An option's own value is not split by the selectors inside it, so it has one row.
      if (depth === levels.length - 1 || !isPrefScope(inner)) return row(member, option.value);
      const rows = under(held, inner, depth + 1, member);
      if (rows.every((drawn) => drawn === null)) return null;
      return (
        <div key={option.value} role="group" aria-label={option.label} className={c.branch}>
          <span className={c.branchName}>{option.label}</span>
          {rows}
        </div>
      );
    });
  return (
    <div id={state.bodyId} role="group" aria-label={state.name} className={c.body}>
      {state.members && scope !== undefined && under(scope, on ? scopeOn(scope, on, overridesOf, chainOf) : scope, 0, undefined)}
    </div>
  );
}
