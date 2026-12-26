import { useEffect, useMemo, useState } from 'react';
import type { NodeId, Scene } from '@weasel-js/core';
import { Slider } from '@weasel-js/ui/components/Slider';
import type { StoatData, StoatLayer } from '../09-actions/model';
import { BOX_COLORS, boxWithColor, colorIndexOf } from './edits';

type StoatScene = Scene<StoatData, StoatLayer>;

/** What the slider says at `index`: the swatch, or, at -1, that the fill is outside the palette. */
const colorText = (index: number): string => (index < 0 ? 'A fill outside the palette' : BOX_COLORS[index]);

/** What the color slider shows for a box, read from the box each render: the swatch, what it says, and why it is
 *  held, if it is. A fill outside the palette sits at -1, below the first swatch, and says so. */
export function boxColorOf(scene: StoatScene, id: NodeId): { value: number; valueText: string; held?: string } {
  const index = colorIndexOf(scene, id);
  const shown = { value: index, valueText: colorText(index) };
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
  // The stop a drag is on, which the thumb shows and speaks while the document keeps the stored fill.
  const [previewing, setPreviewing] = useState<number | null>(null);
  const { value, held } = boxColorOf(scene, id);
  const colorAt = (at: number) => (at < 0 ? undefined : BOX_COLORS[at]);
  return (
    <Slider
      className="stoat-color"
      min={value < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
      thumbs={[{ value: previewing ?? value, valueText: colorText }]}
      disabled={held !== undefined}
      disabledReason={held}
      onInput={([thumb]) => {
        setPreviewing(thumb.value);
        const data = boxWithColor(scene, id, colorAt(thumb.value));
        if (data?.role === 'box') {
          preview.show([[id, { data: (stored) => (stored.role === 'box' ? { ...stored, fill: data.fill } : stored) }]]);
        } else {
          preview.drop();
        }
      }}
      onChange={([thumb]) => {
        const data = boxWithColor(scene, id, colorAt(thumb.value));
        if (data) scene.batch('Color', () => scene.update(id, { data }));
        preview.drop();
        setPreviewing(null);
      }}
      onCancel={() => {
        preview.drop();
        setPreviewing(null);
      }}
    />
  );
}
