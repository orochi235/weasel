import { useEffect, useMemo, useRef, useState } from 'react';
import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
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

interface BoxColorSliderProps {
  scene: StoatScene;
  id: NodeId;
}

/**
 * A slider stepping a box through `BOX_COLORS`. A drag previews the fill as a data override, leaving the document and
 * its history alone; release records one Color entry, and a cancel drops the preview.
 *
 * The slider belongs to one incarnation of the box. A box replaced under the same id, by an Open that loads another
 * document or by a delete that an undo takes back, remounts it, and the unmount ends the drag it had open, so the old
 * drag writes nothing to the new box.
 */
export function BoxColorSlider({ scene, id }: BoxColorSliderProps) {
  return <ColorSliderOf key={scene.incarnation(id) ?? 'gone'} scene={scene} id={id} />;
}

function ColorSliderOf({ scene, id }: BoxColorSliderProps) {
  const preview = useMemo(() => scene.overrides.hold(), [scene]);
  useEffect(() => () => preview.drop(), [preview]);
  // The swatch a drag is previewing, which the slider shows and announces until the drag ends.
  const [previewing, setPreviewing] = useState<number | null>(null);
  // The box the drag began on, so a release that lands before the remount writes to no other.
  const target = useRef<number | undefined>(undefined);
  const { value, valueText, held } = boxColorOf(scene, id, previewing);
  // The track follows the stored fill, so it does not change under the drag.
  const settled = colorIndexOf(scene, id);
  const colorAt = (at: number) => (at < 0 ? undefined : BOX_COLORS[at]);
  const end = () => {
    preview.drop();
    setPreviewing(null);
    target.current = undefined;
  };
  return (
    <Slider
      className="stoat-color"
      min={settled < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
      thumbs={[{ value, valueText }]}
      disabled={held !== undefined}
      disabledReason={held}
      onInput={([thumb]) => {
        target.current ??= scene.incarnation(id);
        setPreviewing(thumb.value);
        const data = boxWithColor(scene, id, colorAt(thumb.value));
        if (data?.role === 'box') {
          preview.show([[id, { data: (stored) => (stored?.role === 'box' ? { ...stored, fill: data.fill } : stored) }]]);
        } else {
          preview.drop();
        }
      }}
      onChange={([thumb]) => {
        // A key's step has no drag before it, so it writes to the box as it is.
        const began = target.current ?? scene.incarnation(id);
        const data = began === scene.incarnation(id) ? boxWithColor(scene, id, colorAt(thumb.value)) : undefined;
        if (data) scene.batch('Color', () => scene.update(id, { data }));
        end();
      }}
      onCancel={end}
    />
  );
}
