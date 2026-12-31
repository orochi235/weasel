import { INHERIT, type Inherit, type Paint } from '@weasel-js/paint';
import type { PaintInherit } from '../../PaintInput';
import { withDrafts, type ParamsSurface } from '../form/commitPolicy';
import { prefFieldProps, type PrefFieldState } from './prefField';
import type { PropertyControlProps } from '../../Properties/PropertyField';
import type { PropertyPaintFieldProps } from '../../Properties/controls/fieldTypes';
import type { LeafContext } from '../form/renderContext';

/**
 * A leaf as one control's props, on any params surface: what is the same whether the control then sits in a row
 * or in a bar. `nested` is a field of an object leaf over a selection, whose paint "None" removes the field. Null
 * for a leaf that is not one control.
 */
export function leafField(ctx: LeafContext, surface: ParamsSurface, nested = false): PropertyControlProps | null {
  const state: PrefFieldState = {
    value: ctx.value,
    mixed: ctx.mixed,
    unset: ctx.unset,
    fields: ctx.fields,
    siblings: ctx.siblings,
    setValue: ctx.setValue,
    update: ctx.update,
    disabled: ctx.disabled,
    ...perNodeState(ctx),
    // The font pickers read the rest of the font from the leaves beside
    // them: the family's substitution probe runs at the weight and style
    // that will paint, and a weight lists what its family has. A mixed
    // selection has no single one; the probe falls back to 400/normal there.
    // A field of an object reads them from its object, `siblings`, which
    // the source may not answer by the fields' paths.
    ...(ctx.siblings === undefined
      ? {
          fontVariant: {
            weight: ctx.source.valueAt(siblingPath(ctx.path, 'fontWeight')).value,
            style: ctx.source.valueAt(siblingPath(ctx.path, 'fontStyle')).value,
          },
          fontFamily: ctx.source.valueAt(siblingPath(ctx.path, 'fontFamily')).value,
        }
      : {}),
  };
  const { settles, textWaitMs } = ctx;
  const settled = prefFieldProps(ctx.pref, state, surface, settles, textWaitMs);
  const field = settled && ctx.drafts
    ? withDrafts(settled, prefFieldProps(ctx.pref, drafting(state, ctx.drafts), surface, settles), surface, settles, ctx.drafts.cancel)
    : settled;
  return field?.kind === 'paint' && nested ? nestedPaint(ctx, field) : field;
}

/** `state` writing through a context's drafts. */
function drafting(state: PrefFieldState, drafts: NonNullable<LeafContext['drafts']>): PrefFieldState {
  return { ...state, setValue: drafts.setValue, ...(state.update ? { update: drafts.update } : {}) };
}

/**
 * What a paint that is a field of an object shows, as a `Fill` or `Stroke`
 * holds one: the paint, `null` for None, or `undefined` when mixed. Absent,
 * from the object or with no object at all, it is None, never unset.
 */
export function nestedPaintValue(ctx: Pick<LeafContext, 'value' | 'mixed'>): Paint | null | undefined {
  if (ctx.mixed) return undefined;
  return ctx.value === undefined || ctx.value === null ? null : ctx.value as Paint;
}

/** What a paint control shows for a paint that is a field of an object, the enclosing container's paint counted:
 *  every node inheriting shows Inherit, some inheriting is Mixed even where the rest hold no paint, and none
 *  inheriting is {@link nestedPaintValue}. `inherit` is present where the leaf can inherit, offering that choice. */
export interface NestedPaintState {
  value: Paint | Inherit | null | undefined;
  mixed: boolean;
  inherit?: PaintInherit;
}

/** {@link NestedPaintState} for `ctx`. */
export function nestedPaintState(ctx: Pick<LeafContext, 'value' | 'mixed' | 'inherit'>): NestedPaintState {
  const { inherit } = ctx;
  const each = inherit?.each ?? [];
  const inheriting = each.filter(Boolean).length;
  const value = inheriting === 0 ? nestedPaintValue(ctx) : inheriting === each.length ? INHERIT : undefined;
  return {
    value,
    mixed: value === undefined,
    ...(inherit ? { inherit: { paint: inherit.paint, onInherit: inherit.set } } : {}),
  };
}

/** {@link nestedPaintState} as a control: None removes the field. */
function nestedPaint(ctx: LeafContext, field: PropertyPaintFieldProps): PropertyPaintFieldProps {
  return {
    ...field,
    ...nestedPaintState(ctx),
    unset: false,
    onChange: (paint) => ctx.setValue(paint ?? undefined),
  };
}

/** The dotted path of the leaf `key` beside the one at `path`. */
function siblingPath(path: string, key: string): string {
  const dot = path.lastIndexOf('.');
  return dot < 0 ? key : `${path.slice(0, dot + 1)}${key}`;
}

/** What an `encoding` needs to read and write each node against its own
 *  object — nothing for a leaf that is not a field of one. */
export function perNodeState(ctx: LeafContext): Pick<PrefFieldState, 'perNode' | 'update'> {
  if (ctx.eachSiblings === undefined) return {};
  const siblings = ctx.eachSiblings;
  return {
    perNode: ctx.each.map((value, i) => ({ value, siblings: siblings[i] })),
    update: ctx.update,
  };
}
