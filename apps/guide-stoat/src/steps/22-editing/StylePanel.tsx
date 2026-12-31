import type { Scene } from '@weasel-js/core';
import type { NodeId, SelectionApi } from '@weasel-js/routing';
import { paintsEqual, type Paint } from '@weasel-js/paint';
import { useActionEdit } from '@weasel-js/ui/components/ActionEdit';
import { Field } from '@weasel-js/ui/components/Field';
import { PaintField } from '@weasel-js/ui/components/PaintField';
import type { StoatData, StoatLayer } from '../18-picking/model';

interface PaintRowProps {
  label: string;
  /** The kit action the row edits through. */
  action: 'setFill' | 'setStroke';
  /** The boxes the action paints, in place of the selection. */
  ids: readonly NodeId[];
  /** Each box's paint; `null` is None. */
  paints: readonly (Paint | null)[];
}

// --8<-- [start:paint-row]
/** One paint of the selected boxes, edited whole. The kit's field reports a drag as previews and one commit, and
 *  `useActionEdit` runs them as one run of the action: a preview on the canvas, then one undo entry. */
function PaintRow({ label, action, ids, paints }: PaintRowProps) {
  // Boxes that disagree have no paint to show: the field says "Mixed", and an edit gives every box the same paint.
  // Paints that draw the same agree, though one leaves out its kind or opacity and the other writes them.
  const mixed = paints.some((paint) => !paintsEqual(paint, paints[0]));
  const edit = useActionEdit(
    action,
    (paint: Paint | null | undefined) => ({ paint: paint ?? null, ids }),
    mixed ? undefined : paints[0],
  );
  // A paint field names itself, so the field around it is a group that shows the label.
  return (
    <Field orientation="row" label={label} group>
      <PaintField
        aria-label={label} value={edit.shown} mixed={edit.shown === undefined}
        onInput={edit.onInput} onChange={edit.onChange} onCancel={edit.onCancel}
      />
    </Field>
  );
}

/** The fill and stroke of the selected boxes. A group has a border and no fill, so the panel names the boxes among
 *  the selection as the action's `ids`, and says so while there are none. */
export function StylePanel({ scene, selection }: { scene: Scene<StoatData, StoatLayer>; selection: SelectionApi }) {
  const boxes = selection.current.flatMap((id) => {
    const data = scene.get(id)?.data;
    return data?.role === 'box' ? [{ id, data }] : [];
  });
  const ids = boxes.map((box) => box.id);
  // A row lives as long as its targets: a new set, or a box replaced under the same id, remounts it, which ends an
  // unfinished edit unkept and forgets the kinds the field remembered for the old boxes.
  const targets = ids.map((id) => `${id}@${scene.incarnation(id) ?? ''}`).join(' ');
  return (
    <div className="stoat-style" role="group" aria-label="Style">
      {boxes.length === 0 ? <p className="stoat-empty">No box selected</p> : (
        <>
          <PaintRow
            key={`fill ${targets}`} label="Fill" action="setFill"
            ids={ids} paints={boxes.map((box) => box.data.fill.paint ?? null)} />
          <PaintRow
            key={`stroke ${targets}`} label="Stroke" action="setStroke"
            ids={ids} paints={boxes.map((box) => box.data.stroke.paint ?? null)} />
        </>
      )}
    </div>
  );
}
// --8<-- [end:paint-row]
