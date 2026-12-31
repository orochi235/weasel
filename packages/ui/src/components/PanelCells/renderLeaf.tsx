/**
 * One `PrefLeaf` and its aggregated value in, its control out, sized and composed the way a selection surface
 * draws it: the one leaf switch (`renderLeaf`) with the panel's object layout and field sizing. `ToolOptionsBar`
 * renders a tool's options through the same function.
 */
import type { ReactNode } from 'react';
import type { ControlForm } from '../ActionButton/controlForm';
import { renderLeaf, type LeafParts } from '../Prefs/leafDrawing/renderLeaf';
import { withRowControl } from '../Prefs/leafDrawing/surfaceControls';
import { PropertyControl, type PropertyControlProps } from '../Properties/PropertyField';
import { ObjectLeaf } from './ObjectLeaf';
import type { LeafContext, LeafRenderer } from './renderContext';
import s from './PanelCells.module.css';

export interface RenderBuiltinOptions {
  /** Identifies the current selection, so a control holding per-selection
   *  scratch (the paint kind memory) is remounted rather than carried over. */
  selectionKey?: string;
  /** True for a field of an object leaf, which writes itself into its parent:
   *  "None" on a nested paint removes the field. */
  nested?: boolean;
  surface?: ControlForm;
  /** The path the leaf is marked under where that is not `ctx.path`: an alias's own key, which the fields of an
   *  object it draws are marked under too. */
  markPath?: string;
}

/** A one-control field, sized as a panel sizes it. */
function panelControl(field: PropertyControlProps, name: string, selectionKey: string): ReactNode {
  switch (field.kind) {
    case 'boolean':
      return <PropertyControl {...withRowControl(field, 'panel')} name={name} className={field.control === 'toggle' ? s.flagToggle : undefined} />;
    case 'number':
      return <PropertyControl {...field} name={name} className={field.control === 'slider' ? s.slider : undefined} />;
    case 'enum':
      // A clearable toggle is a set of exclusive flags, and sits beside other flags sized the way they are.
      return <PropertyControl {...field} name={name} className={field.control === 'toggle' ? (field.onClear ? s.flagToggle : s.toggle) : undefined} />;
    case 'paint':
      // Per-kind switch memory is scratch for one selection; carrying it across would recall the previous node's gradient.
      return <PropertyControl {...field} name={name} key={selectionKey} control="inline" />;
    default:
      return <PropertyControl {...field} name={name} />;
  }
}

/** `path` moved from under `from` to under `to`; `undefined` for a path outside `from`. */
const rebased = (path: string, from: string, to: string): string | undefined =>
  path === from ? to : path.startsWith(`${from}.`) ? to + path.slice(from.length) : undefined;

/** What a panel draws its own way around the one leaf switch. `mark` moves the paths an object leaf is marked under
 *  from where its value lives to its own key. */
export function panelParts(
  renderers: Record<string, LeafRenderer> | undefined, selectionKey: string, nested: boolean, mark?: { from: string; to: string },
): LeafParts {
  return {
    surface: 'panel',
    renderers,
    nested,
    object: (ctx) => (
      <ObjectLeaf ctx={ctx} renderers={renderers} selectionKey={selectionKey} markPath={mark && rebased(ctx.path, mark.from, mark.to)} />
    ),
    control: (field, _ctx, name) => panelControl(field, name, selectionKey),
  };
}

export function renderBuiltin(
  ctx: LeafContext,
  ariaLabel: string,
  renderers?: Record<string, LeafRenderer>,
  { selectionKey = '', nested = false, surface = 'row', markPath }: RenderBuiltinOptions = {},
): ReactNode {
  const mark = markPath === undefined || markPath === ctx.path ? undefined : { from: ctx.path, to: markPath };
  return renderLeaf(ctx, panelParts(renderers, selectionKey, nested, mark), ariaLabel, surface);
}
