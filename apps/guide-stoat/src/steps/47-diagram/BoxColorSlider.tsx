import { useEffect, useMemo, useRef, useState } from 'react';
import type { NodeId, Scene } from '@weasel-js/core';
import { Slider } from '@weasel-js/ui/components/Slider';
import type { StoatData, StoatLayer } from './model';
import { BOX_COLORS, boxWithColor, colorIndexOf } from './edits';

type StoatScene = Scene<StoatData, StoatLayer>;

/** A swatch as the slider says it: its color, and the fill's opacity when that is not whole, so a faded fill is not
 *  announced as the plain swatch. */
function swatchText(scene: StoatScene, id: NodeId, index: number): string {
  const data = scene.get(id)?.data;
  const opacity = data?.role === 'box' ? data.fill.paint?.opacity ?? 1 : 1;
  return opacity === 1 ? BOX_COLORS[index] : `${BOX_COLORS[index]} at ${Math.round(opacity * 100)}% opacity`;
}

/** What the slider says at `index`: the swatch, or, at -1, that the fill is outside the palette. */
function textAt(scene: StoatScene, id: NodeId, index: number): string {
  return index < 0 ? 'A fill outside the palette' : swatchText(scene, id, index);
}

/** What the color slider shows for a box, read from the box each render: the swatch, what it says, and why it is
 *  held, if it is. A fill outside the palette sits at -1, below the first swatch, and says so. `previewing`, the
 *  swatch a drag shows now, is what the slider shows and says while the drag runs, since the preview leaves the stored
 *  box alone. */
export function boxColorOf(
  scene: StoatScene, id: NodeId, previewing: number | null = null,
): { value: number; valueText: string; held?: string } {
  const index = previewing ?? colorIndexOf(scene, id);
  const shown = { value: index, valueText: textAt(scene, id, index) };
  if (scene.get(id) === undefined) return { ...shown, held: 'The box is gone' };
  return scene.isLocked(id) ? { ...shown, held: 'The box is locked' } : shown;
}

/** No drag is running. */
const IDLE = Symbol('idle');
/** The drag's box has left the scene, or been replaced by another with its id: the drag writes nothing more. */
const LOST = Symbol('lost');

/**
 * A slider stepping a box through `BOX_COLORS`. A drag previews the fill as a data override, leaving the document and
 * its history alone; release records one Color entry, and a cancel drops the preview. A drag belongs to the box it
 * began on: once an undo, a delete, or an opened file has put another node under the id, it drops its preview and
 * writes nothing.
 */
export function BoxColorSlider({ scene, id }: { scene: StoatScene; id: NodeId }) {
  const preview = useMemo(() => scene.overrides.hold(), [scene]);
  useEffect(() => () => preview.drop(), [preview]);
  // The swatch a drag is previewing, which the slider announces until the drag ends.
  const [previewing, setPreviewing] = useState<number | null>(null);
  // Which node the running drag began on, as `scene.incarnation` names it.
  const dragging = useRef<number | undefined | typeof IDLE | typeof LOST>(IDLE);
  const { value, valueText, held } = boxColorOf(scene, id, previewing);
  const settled = colorIndexOf(scene, id);
  const colorAt = (at: number) => (at < 0 ? undefined : BOX_COLORS[at]);
  const stop = () => {
    preview.drop();
    setPreviewing(null);
  };
  // Whether the running drag, if any, is still on the node it began on. A key press runs no drag, and is on the box.
  const onItsBox = () => {
    const began = dragging.current;
    if (began === IDLE) return true;
    if (began === LOST || scene.incarnation(id) !== began) {
      dragging.current = LOST;
      return false;
    }
    return true;
  };
  return (
    <Slider
      className="stoat-color"
      min={settled < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
      thumbs={[{ value, valueText }]}
      disabled={held !== undefined}
      disabledReason={held}
      onInput={([thumb]) => {
        if (dragging.current === IDLE) dragging.current = scene.incarnation(id);
        if (!onItsBox()) {
          stop();
          return;
        }
        setPreviewing(thumb.value);
        const data = boxWithColor(scene, id, colorAt(thumb.value));
        if (data?.role === 'box') {
          preview.show([[id, { data: (stored) => (stored?.role === 'box' ? { ...stored, fill: data.fill } : stored) }]]);
        } else {
          preview.drop();
        }
      }}
      onChange={([thumb]) => {
        const data = onItsBox() ? boxWithColor(scene, id, colorAt(thumb.value)) : undefined;
        dragging.current = IDLE;
        if (data) scene.batch('Color', () => scene.update(id, { data }));
        stop();
      }}
      onCancel={() => {
        dragging.current = IDLE;
        stop();
      }}
    />
  );
}
