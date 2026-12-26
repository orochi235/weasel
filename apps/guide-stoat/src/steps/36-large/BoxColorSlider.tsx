import { useEffect, useMemo } from 'react';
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
 *  held, if it is. A fill outside the palette sits at -1, below the first swatch, and says so. */
export function boxColorOf(scene: StoatScene, id: NodeId): { value: number; valueText: string; held?: string } {
  const index = colorIndexOf(scene, id);
  const shown = { value: index, valueText: textAt(scene, id, index) };
  if (scene.get(id) === undefined) return { ...shown, held: 'The box is gone' };
  return scene.isLocked(id) ? { ...shown, held: 'The box is locked' } : shown;
}

/**
 * A slider stepping a box through `BOX_COLORS`. A drag previews the fill as a data override, leaving the document and
 * its history alone; release records one Color entry, and a cancel drops the preview.
 */
export function BoxColorSlider({ scene, id }: { scene: StoatScene; id: NodeId }) {
  const preview = useMemo(() => scene.overrides.hold(), [scene]);
  useEffect(() => () => preview.drop(), [preview]);
  const { value, held } = boxColorOf(scene, id);
  const colorAt = (at: number) => (at < 0 ? undefined : BOX_COLORS[at]);
  return (
    <Slider
      className="stoat-color"
      min={value < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
      thumbs={[{ value, valueText: (at: number) => textAt(scene, id, at) }]}
      disabled={held !== undefined}
      disabledReason={held}
      onInput={([thumb]) => {
        const data = boxWithColor(scene, id, colorAt(thumb.value));
        if (data?.role === 'box') {
          preview.show([[id, { data: (stored) => (stored?.role === 'box' ? { ...stored, fill: data.fill } : stored) }]]);
        } else {
          preview.drop();
        }
      }}
      onChange={([thumb]) => {
        const data = boxWithColor(scene, id, colorAt(thumb.value));
        if (data) scene.batch('Color', () => scene.update(id, { data }));
        preview.drop();
      }}
      onCancel={() => preview.drop()}
    />
  );
}
