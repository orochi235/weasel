import type { ReactNode } from 'react';
import { prefChildrenOf, prefDrawsAsBox, prefObjectOf, prefValueOrDefault, type PrefLeaf, type PrefObject } from '@weasel-js/prefs';
import type { ControlForm } from '../../ActionButton/controlForm';
import { MotifFrame } from '../../MotifFrame';
import { PropertyRow } from '../../Properties/row/PropertyRow';
import { fieldWidthOf, rowWidthOf, type RowWidth } from '../leafDrawing/compound';
import { FORM_FRAMES, headingInline } from '../frames';
import { HiddenBadge, hiddenAttrs } from '../schemaReads/hidden';
import { objectFieldContext } from './objectFieldContext';
import { objectSectionResets, resetObjectSection } from './objectSectionReset';
import { ResetControl } from '../../Properties/rowParts/ResetControl';
import { objectRows, type ObjectLeafParts } from '../schemaReads/objectRows';
import { offAttrs, offTitle } from '../pane/offTitle';
import type { LeafContext } from '../row/PrefsRow';
import { objectChildren } from '../schemaReads/tabRun';
import { leafRowHolds, leafRowStyle } from '../row/leafRowChrome';
import s from '../Prefs.module.css';

/**
 * One value with its fields hanging off it: each field renders its own control through
 * {@link objectFieldContext}, a field holding nothing showing its default as any form leaf does.
 */
export function ObjectLeaf({
  ctx,
  renderField,
  isGroup,
  rowWidth = (leaf) => rowWidthOf(leaf),
  ownRenderer = () => false,
}: {
  ctx: LeafContext;
  /** Draws one field, for a row or for a bar. `siblings` is the object it is a field of. */
  renderField: (ctx: LeafContext, siblings: Record<string, unknown> | undefined, surface?: ControlForm) => ReactNode;
  /** Whether a field's row is a group and not a `<label>`. */
  isGroup: (ctx: LeafContext, siblings: Record<string, unknown> | undefined) => boolean;
  /** The room a field's control needs; `path` is the field's. Default: by its kind alone. */
  rowWidth?: (leaf: PrefLeaf, path: string) => RowWidth;
  /** Whether the form has its own renderer for the field at `path`, which keeps a field marked `heading` a row. */
  ownRenderer?: (leaf: PrefLeaf, path: string) => boolean;
}) {
  const pref = ctx.pref as PrefObject;
  const held = prefObjectOf(pref, ctx.value);
  const off = (path: string): boolean => (ctx.disabledAt ? ctx.disabledAt(path) : ctx.disabled === true);
  const parts: ObjectLeafParts<{ key: string; child: PrefLeaf; field: LeafContext }> = {
    path: ctx.path,
    before: () => objectChildren(ctx),
    off,
    cell: (key, child) => ({ key, child, field: objectFieldContext(ctx, key, child, prefValueOrDefault) }),
    rows: (cells) => cells.flatMap(({ key, child, field }) => {
      const control = renderField(field, held);
      // A renderer that draws nothing collapses its row.
      if (control === null) return [];
      const width = rowWidth(child, field.path);
      const stacked = width !== 'column';
      // The leaf's own mark covers its fields; a field hidden on its own carries one.
      const marked = field.hidden === true && ctx.hidden !== true;
      const custom = ownRenderer(child, field.path);
      if (leafRowStyle(child, custom) !== 'labeled') {
        return [<div key={key} {...hiddenAttrs(marked)}>{marked && <HiddenBadge lead />}{control}</div>];
      }
      const row = (
        <PropertyRow
          key={`field:${key}`}
          label={child.name}
          description={child.description}
          layout={stacked ? 'block' : 'inline'}
          group={isGroup(field, held)}
          disabled={field.disabled}
          holds={leafRowHolds(child, custom)}
          disabledReason={child.disabledReason}
          hint={marked ? <HiddenBadge /> : undefined}
          className={stacked ? undefined : s.objectRow}
        >
          <span className={width === 'filled' ? `${s.rowControl} ${s.rowControlFilled}` : s.rowControl} data-field={fieldWidthOf(child, custom)}>
            {control}
          </span>
        </PropertyRow>
      );
      return [marked ? <div key={`field:${key}`} {...hiddenAttrs(true)}>{row}</div> : row];
    }),
    barCells: (cells) => cells.flatMap(({ key, field }) => {
      const content = renderField(field, held, 'bar');
      return content == null ? [] : [{ kind: 'cell' as const, path: `${ctx.path}.${key}`, content }];
    }),
    // Named for its section, as a group's heading control is named for the group.
    heading: (key, leaf, section) => {
      const field = objectFieldContext(ctx, key, { ...leaf, name: section.name }, prefValueOrDefault);
      return ownRenderer(leaf, field.path) ? undefined : <span key={`heading:${key}`} className={s.headingControl}>{renderField(field, held)}</span>;
    },
    // A resettable section resets its fields in each target's own object, as one edit.
    reset: (section) => {
      if (ctx.offersReset === false) return undefined;
      const due = objectSectionResets(ctx, section, prefValueOrDefault);
      return <ResetControl key="reset" name={section.name || 'all'} disabled={due.length === 0} onReset={() => resetObjectSection(ctx, due)} />;
    },
    lead: (key, section) => (section.description ? [<p key={`desc:${key}`} className={s.paneDesc}>{section.description}</p>] : []),
    frame: (key, section, inner, { labeled, path, control }) => {
      // With no title to sit beside, a section's reset goes ahead of its rows.
      const ahead = labeled || control == null ? [] : [<div key={`head:${key}`} className={s.headed}>{control}</div>];
      if (section.as === 'fragment') return [...ahead, ...inner];
      if (prefDrawsAsBox(section.as)) {
        return [
          <MotifFrame
            key={`panel:${key}`}
            motif={section.motif}
            fallback={FORM_FRAMES.labeled}
            // The title dims and the frame keeps `data-disabled`, but no `disabled`: its scope would disable a switch row in the body. Each row disables itself.
            title={labeled ? offTitle(section.name, off(path)) : undefined}
            inline={labeled ? headingInline(false, control) : undefined}
            note={section.description || undefined}
            level={4}
            className={`${s.panePanel} ${s.objectPanel}`}
            attrs={offAttrs(off(path))}
          >
            {ahead}
            {inner}
          </MotifFrame>,
        ];
      }
      const title = labeled ? <h4 key={`group:${key}`} className={s.objectGroup}>{offTitle(section.name, off(path))}</h4> : null;
      // The title dims itself, so the control sits beside it and not in it, where it would dim too.
      const heading = title && control != null ? [<div key={`head:${key}`} className={s.headed}>{title}{control}</div>] : title ? [title] : ahead;
      return [...heading, ...parts.lead!(key, section), ...inner];
    },
  };
  return <div className={s.objectLeaf}>{objectRows(prefChildrenOf(pref), parts)}</div>;
}
