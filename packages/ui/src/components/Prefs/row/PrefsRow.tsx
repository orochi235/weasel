import { type ReactNode } from 'react';
import {
  prefAliasName,
  prefValueOrDefault,
  prefValueAt,
  type PrefAlias,
  type PrefAliasTargets,
  type PrefGroup,
  type PrefLeaf,
  type PrefsSource,
  prefDrawsSeveral,
} from '@weasel-js/prefs';
import type { BarCell, BarLeafNode } from '../../PrefsBar/barNodes';
import { drawn } from '../../MotifFrame/root';
import type { ControlForm } from '../../ActionButton/controlForm';
import { aliasDisabledAt } from '../schemaReads/aliasDisabledAt';
import { prefDrawsActionRow } from '../leafKinds/registeredActions';
import { aliasOfNothing, prefDrawsNoControl, PrefWords } from '../leafKinds/PrefWords';
import { fieldWidthOf, rowWidthOf } from '../leafDrawing/compound';
import type { EntryAt } from '../entries/entry';
import { leafAtValues } from '../leafDrawing/leafAtValues';
import { ObjectLeaf } from '../leafKinds/ObjectLeaf';
import { controlIsGroup, PropertyControl } from '../../Properties/PropertyField';
import { PropertyRow } from '../../Properties/row/PropertyRow';
import { BareRow } from '../../Properties/rowParts/rowError';
import { RowScope } from '../../Properties/rowParts/rowScope';
import { leafRendererOf, rendererOf } from '../../PrefsSource/rendererOf';
import type { LiveControl } from '../form/commitPolicy';
import { leafField } from '../leafDrawing/leafField';
import { renderLeaf, renderLeafControl, type LeafParts } from '../leafDrawing/renderLeaf';
import type { PrefFieldChoice } from '../schemaReads/schema';
import { dropValuePath, type PrefDrop } from '../drag/drop';
import { HiddenBadge, marksHidden } from '../schemaReads/hidden';
import { withRowControl } from '../leafDrawing/surfaceControls';
import { offersReset, autoTracked, rowReset } from './reset';
import { selectionAttrs } from '../schemaReads/selection';
import { SplitBody, SplitHead, SplitMarks, SplitToggle, splitRowState } from '../split/SplitRow';
import type { SplitCtx } from '../split/splitRows';
import { Described, noteText, RowNote } from './RowNote';
import { ResetControl } from '../../Properties/rowParts/ResetControl';
import type { RowNoteModel } from './rowNotes';
import { placeAttrs, type FormNotes } from '../form/useFormNotes';
import s from '../Prefs.module.css';
import n from './Noted.module.css';

import type { LeafContext, LeafRenderer } from '../form/renderContext';

export type { LeafContext, LeafRenderer };

/** What a prefs form hands every row it draws: the values, the callbacks, and how the form is set up. */
export interface WalkCtx {
  /** Where the form reads, writes, and resets its leaves. */
  source: PrefsSource;
  values: unknown;
  onChange: (path: string, value: unknown) => void;
  renderers?: Record<string, LeafRenderer>;
  auto?: ReadonlySet<string>;
  mixed?: ReadonlySet<string>;
  onAutoChange?: (path: string, next: boolean) => void;
  /** Puts the leaf or the group at a path back as its schema says, where the owner does that itself. */
  onReset?: (path: string) => void;
  inheritHint?: (path: string) => string | undefined;
  canInherit?: (path: string) => boolean;
  fields?: readonly PrefFieldChoice[];
  /** The schema the form's aliases point into, as its conditions leave it: what an alias row is drawn from. */
  targets?: PrefAliasTargets;
  /** The schema as the form's conditions found it, before they hid anything: where a rail page cuts its rows into
   *  runs, and which tabs share a strip, so a row or an open tab stays while a condition hides a group beside it. */
  unconditioned?: PrefGroup;
  /** Paths of the rows whose labels are drawn as changed. */
  changed?: ReadonlySet<string>;
  /** What is wrong with a row's value, by its path. */
  errors?: ReadonlyMap<string, ReactNode>;
  /** Paths of the rows and groups the form marks as selected. */
  selected?: readonly string[];
  /** The one of `selected` the form brings into view and opens the page of. */
  lead?: string | null;
  /** The drop the form is drawing. */
  drop?: PrefDrop | null;
  /** The form takes drops, so a bar in it keeps every cell on its line to drop beside. */
  droppable?: boolean;
  /** Paths of the leaves, fields, and groups a failed `enableIf` disables. */
  disabled?: ReadonlySet<string>;
  /** Of `disabled`, what the schema's own conditions disable: a group here is held with everything under it, where one
   *  the form's owner named (`disabledPaths`) only dims its name. */
  heldOff?: ReadonlySet<string>;
  /** Paths of the actions whose `activeIf` holds. */
  active?: ReadonlySet<string>;
  /** Paths of the leaves, fields, and groups a failed `showIf` hides, in a form that draws them marked. */
  hidden?: ReadonlySet<string>;
  /** The form draws a leaf marked `hidden` (`PrefsForm`'s `showHidden`). */
  showHidden?: boolean;
  /** The form draws a group with no row in it (`PrefsForm`'s `showEmpty`). */
  keepEmpty?: boolean;
  /** Answers the conditions that read an entry of a list or a map, for that entry. */
  entryAt?: EntryAt;
  /** Which live controls write only the value an edit settles on. */
  settles?: Readonly<Record<LiveControl, boolean>>;
  /** How long live text waits for the next keystroke before it is written, in ms. */
  textWaitMs?: number;
  /** What the form was given to split values with, and which rows are open. */
  split?: SplitCtx;
  /** What each row says of the scope and the layer the form edits, in a form that edits one. */
  notes?: FormNotes;
  /** A surface that draws its leaves itself and its groups as the form does: a standalone `Bar`'s opened
   *  group. A leaf's row and a nested bar's cells are its, and a `heading` leaf stays a row. */
  leaves?: {
    row: (node: BarLeafNode) => ReactNode;
    cells: (leaves: readonly BarLeafNode[]) => BarCell[];
  };
}

/**
 * The leaf a form draws for `pref`, and where its value lives when that is not the leaf's own path: an alias is
 * drawn as the leaf it points at. An alias of nothing is itself where the form has a renderer for its path, `own`,
 * and null otherwise.
 */
export function shownLeaf(ctx: WalkCtx, pref: PrefLeaf, own: string): { pref: PrefLeaf; at?: string } | null {
  if (pref.kind !== 'alias' || ctx.renderers?.alias) return { pref };
  const shown = ctx.targets?.shown(pref as PrefAlias);
  if (shown) return { pref: shown.leaf, at: shown.path };
  return rendererOf(ctx.renderers, own) ? { pref } : null;
}

/** A leaf's row. `at` says `pref` is already the leaf an alias at `path` shows, and where its value lives. */
export function PrefRow({ ctx, path, pref, at }: { ctx: WalkCtx; path: string; pref: PrefLeaf; at?: string }) {
  if (ctx.leaves) return ctx.leaves.row(at === undefined ? { path, leaf: pref } : { path, leaf: pref, at });
  const shown = at === undefined ? shownLeaf(ctx, pref, path) : { pref, at };
  if (shown) return <LeafRow ctx={ctx} path={path} pref={shown.pref} at={shown.at} />;
  const alias = pref as PrefAlias;
  // An alias of nothing is a wiring fault, shown where it sits and not dropped from the form.
  return (
    <div className={s.rowSlot} {...selectionAttrs(path, ctx, true)}>
      <PropertyRow label={prefAliasName(alias)} description={alias.description} className={s.row}
        hint={marksHidden(ctx.hidden, path) ? <HiddenBadge /> : undefined}>
        <span className={s.unrenderable}>{aliasOfNothing(alias)}</span>
      </PropertyRow>
    </div>
  );
}

/**
 * What a leaf's renderer is given, read from the form's values, and whether the leaf's auto state can be toggled.
 * `at` is where the value lives when that is not the leaf's `own` path: the target of an alias.
 */
export function prefRenderContext(
  ctx: WalkCtx, own: string, pref: PrefLeaf, at?: string,
): { renderCtx: LeafContext; toggles: boolean } {
  const path = at ?? own;
  // A placeholder shows what its node shows where it was dragged from.
  const from = at ?? dropValuePath(ctx.drop, own);
  const stored = prefValueAt(ctx.values, from);
  const mixed = ctx.mixed?.has(from) ?? false;
  const { onAutoChange } = ctx;
  const inside = at === undefined ? undefined : ctx.targets;
  const off = ctx.disabled?.has(own) ?? false;
  const entryAt = inside?.entryAt ?? ctx.entryAt;
  const toggles = autoTracked(ctx, path);
  const value = mixed ? undefined : prefValueOrDefault(pref, stored);
  const reset = rowReset(ctx, path, pref);
  const renderCtx: LeafContext = {
    path,
    ...(at === undefined ? {} : { rowPath: own }),
    pref: leafAtValues(pref, ctx.values),
    source: ctx.source,
    value,
    each: mixed ? [] : [value],
    values: ctx.values,
    ...(ctx.changed?.has(path) ? { changed: true } : {}),
    mixed,
    setValue: (v) => ctx.onChange(path, v),
    update: (fn) => ctx.source.update(path, fn),
    ...(reset ? { reset } : {}),
    offersReset: offersReset(ctx),
    mixedAt: (at, below = false) => pathIsMixed(ctx.mixed, from + at.slice(path.length), below),
    setValueAt: ctx.onChange,
    auto: ctx.auto?.has(from) ?? false,
    setAuto: (next) => {
      if (toggles) onAutoChange?.(path, next);
    },
    ...(ctx.fields ? { fields: ctx.fields } : {}),
    disabled: off || inside?.disabledAt(path) === true,
    // The row answers by the form's own schema, at its own path; what is inside an alias's by its target's.
    disabledAt: inside ? aliasDisabledAt(inside, off, path) : (at) => ctx.disabled?.has(at) ?? false,
    ...(ctx.active?.has(own) ? { active: true } : {}),
    ...(ctx.active ? { activeAt: (at: string) => ctx.active!.has(at) } : {}),
    ...(ctx.hidden ? { hidden: ctx.hidden.has(own), hiddenAt: inside?.hiddenAt ?? ((at: string) => ctx.hidden!.has(at)) } : {}),
    ...(entryAt ? { entryAt } : {}),
    ...(ctx.settles ? { settles: ctx.settles } : {}),
    ...(ctx.textWaitMs ? { textWaitMs: ctx.textWaitMs } : {}),
  };
  return { renderCtx, toggles };
}

/** Whether `mixed` marks `path`, or with `below`, `path` or any path under it. */
export function pathIsMixed(mixed: ReadonlySet<string> | undefined, path: string, below: boolean): boolean {
  if (mixed === undefined) return false;
  if (mixed.has(path)) return true;
  if (!below) return false;
  for (const at of mixed) if (at.startsWith(`${path}.`)) return true;
  return false;
}

/** One leaf's row. `at` is where its value lives when that is not the row's own `path`: the target of an alias. */
function LeafRow({ ctx, path: own, pref, at }: { ctx: WalkCtx; path: string; pref: PrefLeaf; at?: string }) {
  const { renderCtx, toggles } = prefRenderContext(ctx, own, pref, at);
  const { path, auto: inherited, setAuto } = renderCtx;

  const marked = marksHidden(ctx.hidden, own);
  const custom = leafRendererOf(ctx.renderers, renderCtx, pref.kind);
  if (prefDrawsNoControl(pref) && !custom) {
    return (
      <div className={s.rowSlot} data-wide="" {...selectionAttrs(own, ctx, true)}>
        {marked && <HiddenBadge lead />}
        <PrefWords pref={pref} />
      </div>
    );
  }
  const control = custom ? custom(renderCtx) : renderBuiltin(renderCtx, ctx.renderers);
  if (custom && control === null) return null;

  const width = rowWidthOf(pref, ctx.renderers, renderCtx);
  const stacked = width !== 'column';
  const split = splitRowState(ctx.split, pref, own, path, at !== undefined, renderCtx.mixedAt?.(path, true) === true);
  const toggleSplit = (): void => ctx.split!.setOpen(own, !split!.open);
  const members = split?.open && (
    <SplitBody ctx={renderCtx} state={split} split={ctx.split!}
      parts={{ renderControl: (of) => renderPrefControl(of, ctx.renderers), isGroup: (of) => rowIsGroup(of, ctx.renderers), custom: custom !== undefined, width }} />
  );

  const note = ctx.notes?.at(path, pref, renderCtx.value);
  const said = note !== undefined && noteText(note) !== '';
  const noteEl = said ? <RowNote note={note} id={ctx.notes!.idOf(own)} go={ctx.notes!.goFrom(own)} /> : null;

  // `block` leaves own their chrome (embedded editors with their own
  // header), and an action's button reads its own label — no label/tooltip row.
  if (pref.block || (!custom && prefDrawsActionRow(pref))) {
    const error = ctx.errors?.get(path);
    return (
      <div className={s.rowSlot} data-wide="" data-invalid={drawn(error) ? '' : undefined} {...selectionAttrs(own, ctx, true)} {...placeAttrs(note)}>
        {marked && <HiddenBadge lead />}
        {(split || noteEl || note?.own) && (
          <SplitHead state={split} onToggle={toggleSplit}>
            {note && <span className={n.dot} aria-hidden="true" {...placeAttrs(note)} />}
            {note && !custom && renderCtx.reset && <RowReset pref={pref} note={note} reset={renderCtx.reset} disabled={renderCtx.disabled} />}
            {noteEl}
          </SplitHead>
        )}
        {note
          ? <div data-pref-described=""><Described text={custom ? noteText(note) : note.text} within="[data-pref-described]"><BareRow error={error}>{control}</BareRow></Described></div>
          : <BareRow error={error}>{control}</BareRow>}
        {members}
      </div>
    );
  }
  const inheritHint = inherited ? ctx.inheritHint?.(path) : undefined;
  const drawsFields = custom === undefined && (pref.kind === 'object' || pref.kind === 'union');

  const className = [s.row, stacked && s.rowStacked, note && n.row].filter(Boolean).join(' ');
  const row = (
    // An inherited leaf's value comes already resolved, so the control keeps drawing it; an edit pins.
    <RowScope changed={ctx.changed?.has(path)} error={ctx.errors?.get(path)} auto={inherited}
      onAutoChange={toggles ? setAuto : undefined} {...(note ? { note: note.text } : { onReset: renderCtx.reset })}>
      <PropertyRow
        label={pref.name}
        mixed={renderCtx.mixedAt?.(path, true)}
        description={pref.description}
        layout={stacked ? 'block' : 'inline'}
        className={className}
        group={rowIsGroup(renderCtx, ctx.renderers)}
        hint={marked || split ? <>{marked && <HiddenBadge />}{inheritHint}{split && <SplitMarks levels={split.shape.levels} />}</> : inheritHint}
        disabled={renderCtx.disabled}
        disabledReason={pref.disabledReason}
        // An object's fields and a union's tag each answer by their own path, so a switch among them stays live.
        holds={!drawsFields}
      >
        <span className={width === 'filled' ? `${s.rowControl} ${s.rowControlFilled}` : s.rowControl} data-field={fieldWidthOf(pref, custom !== undefined)}
          // Each field in it has a row of its own, so the note is the whole's to be described by.
          {...(said && drawsFields ? { role: 'group', 'aria-label': pref.name, 'aria-describedby': ctx.notes!.idOf(own) } : {})}>
          {control}
          {split && <SplitToggle state={split} onToggle={toggleSplit} />}
        </span>
      </PropertyRow>
    </RowScope>
  );
  return (
    <div className={note ? `${s.rowSlot} ${n.slot}` : s.rowSlot} data-wide={pref.kind === 'object' || stacked || Array.isArray(pref.default) ? '' : undefined}
      data-noted={note ? '' : undefined} {...selectionAttrs(own, ctx, true)} {...placeAttrs(note)}>
      {note ? <div className={n.line}>{row}<RowReset pref={pref} note={note} reset={renderCtx.reset} disabled={renderCtx.disabled} /></div> : row}
      {noteEl}
      {members}
    </div>
  );
}

/** The slot after a row's control in a form that edits a scope or a layer, holding the row's reset where it has one. */
function RowReset({ pref, note, reset, disabled }: { pref: PrefLeaf; note: RowNoteModel; reset?: () => void; disabled?: boolean }) {
  return <span className={n.reset}>{reset && <ResetControl name={pref.name || 'this setting'} label={note.reset} onReset={reset} disabled={disabled} />}</span>;
}

/** What a form draws its own way around the one leaf switch: an object leaf's rows, and a field's control. */
function formParts(renderers: Record<string, LeafRenderer> | undefined): LeafParts {
  return {
    surface: 'form',
    renderers,
    object: (ctx) => (
      <ObjectLeaf
        ctx={ctx}
        renderField={(field, held, on) => renderPrefControl(field, renderers, held, on)}
        isGroup={(field, held) => rowIsGroup(field, renderers, held)}
        rowWidth={(leaf, path) => rowWidthOf(leaf, renderers, { path })}
        ownRenderer={(leaf, path) => rendererOf(renderers, path, leaf.kind) !== undefined}
      />
    ),
    control: (field, _ctx, name) =>
      field.kind === 'number'
        ? <PropertyControl {...field} name={name} steppers={field.accepts === undefined} />
        : <PropertyControl {...withRowControl(field, 'form')} name={name} />,
  };
}

const within = (ctx: LeafContext, siblings: Record<string, unknown> | undefined): LeafContext =>
  (siblings === undefined ? ctx : { ...ctx, siblings });

/** A leaf's control with no row around it, as it is drawn nested in another's value: by the app's renderer for its
 *  path or its kind, where it has one. `siblings` is the object it is a field of. */
export function renderPrefControl(
  ctx: LeafContext,
  renderers: Record<string, LeafRenderer> | undefined,
  siblings?: Record<string, unknown>,
  surface: ControlForm = 'row',
): ReactNode {
  return renderLeafControl(within(ctx, siblings), formParts(renderers), surface);
}

function renderBuiltin(ctx: LeafContext, renderers: Record<string, LeafRenderer> | undefined): ReactNode {
  return renderLeaf(ctx, formParts(renderers));
}

/** Whether a leaf's row is a group and not a `<label>`: its control is several, or one a label may not wrap. */
function rowIsGroup(
  ctx: LeafContext,
  renderers: Record<string, LeafRenderer> | undefined,
  siblings?: Record<string, unknown>,
): boolean {
  if (prefDrawsSeveral(ctx.pref)) return true;
  const custom = leafRendererOf(renderers, ctx, ctx.pref.kind);
  if (custom) return typeof custom.group === 'function' ? custom.group(ctx) : custom.group === true;
  const field = leafField(within(ctx, siblings), 'form');
  return field !== null && controlIsGroup(field);
}
