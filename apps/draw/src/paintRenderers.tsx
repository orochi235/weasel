import type { Paint } from '@weasel-js/core';
import { INHERIT, type Inherit } from '@weasel-js/paint';
import { useActionEdit } from '@weasel-js/ui/components/ActionEdit';
import { PaintInput } from '@weasel-js/ui/components/PaintInput';
import { nestedPaintState, type LeafContext, type LeafRenderer } from '@weasel-js/ui/components/PanelCells';

/** The actions a paint leaf writes through. */
type PaintActionId = 'setFill' | 'setStroke';

/**
 * A paint leaf routed through an action, so a scrub coalesces into one undo
 * entry instead of one per tick. The control itself is the kit's `PaintInput`
 * — the app supplies only which action the writes land on.
 */
export function wdPaintRenderer(actionId: PaintActionId): LeafRenderer {
  return (ctx) => <WdPaintLeaf ctx={ctx} actionId={actionId} />;
}

/** The action's params for a paint the control wrote. PaintInput writes only a paint or None; Inherit goes through
 *  the leaf's `inherit.set`, never the action. */
const paintParams = (paint: Paint | Inherit | null | undefined) => ({ paint: paint === INHERIT ? null : paint ?? null });

/** A fill's or a stroke's paint: the paint, None, Inherit, or Mixed. */
export function WdPaintLeaf({ ctx, actionId }: { ctx: LeafContext; actionId: PaintActionId }) {
  const { value, mixed, inherit } = nestedPaintState(ctx);
  const edit = useActionEdit(actionId, paintParams, value);
  return (
    <PaintInput
      subject={ctx.selectionKey}
      value={edit.shown}
      mixed={mixed}
      {...(inherit ? { inherit } : {})}
      aria-label={ctx.pref.name}
      onInput={edit.onInput}
      onChange={edit.onChange}
      onCancel={edit.onCancel}
    />
  );
}

export const WD_RENDERERS: Record<string, LeafRenderer> = {
  'data.fill.paint': wdPaintRenderer('setFill'),
  // The stroke's paint row inside its object leaf; the other fields render
  // from the schema. Keyed at the child path so the object rows survive.
  'data.stroke.paint': wdPaintRenderer('setStroke'),
};
