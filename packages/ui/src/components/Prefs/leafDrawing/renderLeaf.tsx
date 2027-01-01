/**
 * The one switch from a leaf's kind to what draws it, for every params surface. A surface hands in the parts
 * that are its own: how an object leaf lays out its fields, and how a one-control field is sized.
 */
import type { ReactNode } from 'react';
import { prefListHeld, type PrefList, prefLeafLacks, prefTaggedAs, prefVariantOf, type PrefAction, type PrefActions, type PrefAlias, type PrefLeaf, type PrefMap, type PrefUnion } from '@weasel-js/prefs';
import { renderBarLeaf, withBarLabel } from '../../Bar/fields/renderBarLeaf';
import { drawsBarForm, type ControlForm } from '../../ActionButton/controlForm';
import type { PropertyControlProps } from '../../Properties/PropertyField';
import type { ParamsSurface } from '../form/commitPolicy';
import { entriesDisabled, entryConditions } from '../entries/entry';
import { leafField } from './leafField';
import { leafAtValues } from './leafAtValues';
import { ListLeaf } from '../entries/ListLeaf';
import { MapEditor } from '../entries/MapEditor';
import { ActionLeaf } from '../leafKinds/ActionLeaf';
import { ActionsLeaf } from '../leafKinds/ActionsLeaf';
import { PrefMixed } from '../leafKinds/PrefMixed';
import { leafRendererOf, rendererOf } from '../../PrefsSource/rendererOf';
import { aliasOfNothing, prefDrawsNoControl, PrefWords } from '../leafKinds/PrefWords';
import type { LeafContext, LeafRenderer } from '../form/renderContext';
import { UnionPicker, unionReads } from '../leafKinds/UnionPicker';
import { isReadout, readoutUnder } from './readout';
import s from '../Prefs.module.css';

/** What a surface draws its own way, around the one switch. */
export interface LeafParts {
  /** Which surface's control policy the fields follow. */
  surface: ParamsSurface;
  renderers?: Record<string, LeafRenderer>;
  /** An object leaf's fields, and a union's chosen variant's. */
  object: (ctx: LeafContext) => ReactNode;
  /** A one-control field, sized the surface's way. `name` is its accessible name. */
  control: (field: PropertyControlProps, ctx: LeafContext, name: string) => ReactNode;
  /** A field of an object leaf over a selection: its paint's "None" removes the field. */
  nested?: boolean;
}

/** What a leaf drawn inside this one's value is told: an entry of a list or a map, holding one value of its own,
 *  under the conditions over that entry. A list's entry drafts the list with it replaced; a map's drafts through
 *  `draft`, which its editor builds from its rows, and has no drafts without one. */
function sharedEditability(ctx: LeafContext): Pick<LeafContext, 'eachEditable'> {
  return { eachEditable: ctx.eachEditable && [ctx.eachEditable.some(Boolean)] };
}

export function entryContext(
  ctx: LeafContext, key: string | number, item: PrefLeaf, value: unknown, set: (next: unknown) => void, name?: string,
  draft: ((next: unknown) => void) | undefined = typeof key === 'number' && ctx.drafts ? entryDraft(ctx.value, key, ctx.drafts.setValue) : undefined,
): LeafContext {
  const path = `${ctx.path}.${key}`;
  const { item: conditioned, ...conditions } = entryConditions(ctx, path, item, value);
  // Bounds read from the form's values, as an object's field and a row have them.
  const drawn = ctx.values === undefined ? conditioned : leafAtValues(conditioned, ctx.values);
  return {
    ...ctx,
    ...conditions,
    path,
    rowPath: undefined,
    pref: readoutUnder(ctx.pref, name === undefined ? drawn : { ...drawn, name }),
    value,
    mixed: false,
    unset: value === undefined,
    each: [value],
    ...sharedEditability(ctx),
    siblings: undefined,
    eachSiblings: undefined,
    mixedAt: undefined,
    setValueAt: undefined,
    setValue: set,
    update: (fn) => set(fn(value)),
    drafts: draft && { setValue: draft, update: (fn) => draft(fn(value)), cancel: ctx.drafts?.cancel },
    reset: undefined,
    inherit: undefined,
  };
}

/** Whether `renderers` has one for an entry of the list at `path` (`'tags.0'`). */
function namesAnEntry(renderers: LeafParts['renderers'], path: string): boolean {
  const prefix = `${path}.`;
  return renderers !== undefined && Object.keys(renderers).some((key) => key.startsWith(prefix) && /^\d+$/.test(key.slice(prefix.length)));
}

/** A writer of the entry `index` of the list `whole` that drafts the whole list with that entry replaced. */
function entryDraft(whole: unknown, index: number, setWhole: (next: unknown) => void): (next: unknown) => void {
  return (next) => {
    const entries = Array.isArray(whole) ? [...(whole as unknown[])] : [];
    entries[index] = next;
    setWhole(entries);
  };
}

/** A leaf drawn inside another's value: by the surface's renderer for its path or its kind, else the built-in. */
export function renderNestedLeaf(ctx: LeafContext, parts: LeafParts, name = ctx.pref.name): ReactNode {
  const custom = rendererOf(parts.renderers, ctx.path, ctx.pref.kind);
  // An entry keeps an explicit `null` paint as None: only an object's field over a selection drops it.
  return custom ? custom(ctx) : renderLeaf(ctx, { ...parts, nested: false }, name);
}

/** A built-in leaf's control in `form`: its bar form in a bar's, else its row form. `name` is its accessible name. */
export function renderLeaf(ctx: LeafContext, parts: LeafParts, name = ctx.pref.name, form: ControlForm = 'row'): ReactNode {
  const { pref, value, mixed, setValue } = ctx;
  const lacks = prefLeafLacks(pref);
  if (lacks !== undefined) return <span className={s.unrenderable}>({pref.kind}: no renderer, no {lacks})</span>;
  if (drawsBarForm(form)) {
    return renderBarLeaf({
      leaf: pref,
      path: ctx.path,
      name,
      field: leafField(ctx, parts.surface, parts.nested),
      disabled: ctx.disabled,
      active: ctx.active,
      source: ctx.source,
      selectionKey: ctx.selectionKey,
      row: () => renderLeaf(ctx, parts, name),
    });
  }
  if (pref.kind === 'object') return parts.object(ctx);
  if (mixed && (pref.kind === 'list' || pref.kind === 'map')) {
    return <PrefMixed onReplace={ctx.disabled || isReadout(pref) ? undefined : () => setValue(pref.kind === 'list' ? prefListHeld(pref as PrefList, []) : {})} />;
  }
  if (pref.kind === 'list') {
    return (
      <ListLeaf
        ctx={ctx}
        surface={parts.surface}
        drawsStrings={parts.renderers?.string !== undefined || namesAnEntry(parts.renderers, ctx.path)}
        renderItem={(item) => renderNestedLeaf(item, parts)}
      />
    );
  }
  if (pref.kind === 'map') {
    const map = pref as PrefMap;
    return (
      <MapEditor
        pref={map}
        value={value}
        onChange={setValue}
        onDraft={ctx.drafts?.setValue}
        disabled={entriesDisabled(ctx)}
        entryDisabled={(key, held) => entryConditions(ctx, `${ctx.path}.${key}`, map.item, held).disabled === true}
        readOnly={isReadout(map)}
        renderValue={(held, set, entryName, key, draft) => renderNestedLeaf(entryContext(ctx, key, map.item, held, set, entryName, draft), parts)}
      />
    );
  }
  if (pref.kind === 'union') {
    const union = pref as PrefUnion;
    // A target holding no object yet is built from the variant's default, which carries no tag.
    // Fields under a tag that names no variant edit the default it reads as, for every target of a selection.
    const read = (held: unknown): unknown => unionReads(union, held);
    const each = ctx.each.map(read);
    // Targets of different variants share no fields to draw.
    const split = mixed && (each.length < 2 || new Set(each.map((v) => prefVariantOf(union, v)?.[0])).size > 1);
    const tagged = (key: string, parent: LeafContext['update']): LeafContext['update'] => (fn) =>
      parent((prev, siblings) => {
        const next = fn(read(prev), siblings);
        return next !== null && typeof next === 'object' ? prefTaggedAs(union, next as Record<string, unknown>, key) : next;
      });
    const shown = mixed ? each[0] : read(value);
    // The tag is a field of the union's value with a status of its own: a union enabled by its tag leaves it live.
    const tagOff = ctx.disabledAt ? ctx.disabledAt(`${ctx.path}.${union.tag}`) : ctx.disabled;
    return (
      <UnionPicker pref={union} value={shown} mixed={split} disabled={tagOff} readOnly={isReadout(union)} onChange={setValue}>
        {(variant, key) => {
          const draft = ctx.drafts && tagged(key, ctx.drafts.update);
          return parts.object({
            ...ctx,
            ...(mixed ? { each } : { value: shown, each: [shown], eachSiblings: ctx.eachSiblings && [ctx.siblings], ...sharedEditability(ctx) }),
            pref: readoutUnder(union, variant),
            update: tagged(key, ctx.update),
            ...(draft ? { drafts: { ...ctx.drafts, update: draft, setValue: (v: unknown) => draft(() => v) } } : {}),
          });
        }}
      </UnionPicker>
    );
  }
  if (pref.kind === 'action') return <ActionLeaf leaf={pref as PrefAction} path={ctx.path} disabled={ctx.disabled} active={ctx.active} form={form} source={ctx.source} />;
  if (pref.kind === 'actions') return <ActionsLeaf leaf={pref as PrefActions} path={ctx.path} disabled={ctx.disabled} form={form} />;
  if (prefDrawsNoControl(pref)) return <PrefWords pref={pref} />;
  // A surface draws a resolved alias as its target, so one that reaches here points at nothing.
  if (pref.kind === 'alias') return <span className={s.unrenderable}>{aliasOfNothing(pref as PrefAlias)}</span>;
  const field = leafField(ctx, parts.surface, parts.nested);
  // App-defined kind with no `renderers` entry: a labeled placeholder, not a crash.
  if (field === null) return <span className={s.unrenderable}>({pref.kind}: no renderer)</span>;
  return parts.control(field, ctx, name);
}

/** A leaf's renderer for its path or its kind where the surface has one, else the built-in; for a bar, with its words. */
export function renderLeafControl(ctx: LeafContext, parts: LeafParts, form: ControlForm = 'row', name?: string): ReactNode {
  const custom = leafRendererOf(parts.renderers, ctx, ctx.pref.kind);
  if (!custom) return renderLeaf(ctx, parts, name, form);
  return drawsBarForm(form) ? withBarLabel(ctx.pref, custom(ctx)) : custom(ctx);
}
