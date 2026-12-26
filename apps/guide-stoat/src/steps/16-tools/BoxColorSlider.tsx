import { useEffect, useMemo } from 'react';
import type { NodeId, Scene } from '@weasel-js/core';
import { Slider, type SliderStop } from '@weasel-js/ui/components/Slider';
import type { StoatData, StoatLayer } from '../09-actions/model';
import { BOX_COLORS, boxWithColor, colorIndexOf } from './edits';

type StoatScene = Scene<StoatData, StoatLayer>;

/** What a fill outside the palette says, at -1 below the first swatch. */
const OUTSIDE = 'A fill outside the palette';
/** One stop per swatch, labeled with its color, and one at -1 for a fill outside the palette. The slider draws none of
 *  them; a thumb on one speaks its label, the swatch it is at now, through a drag as well as at rest. */
const COLOR_STOPS: readonly SliderStop[] = [
  { value: -1, label: OUTSIDE }, ...BOX_COLORS.map((color, value) => ({ value, label: color })),
];

/** What the color slider shows for a box, read from the box each render: the swatch, what it says, and why it is
 *  held, if it is. A fill outside the palette sits at -1, below the first swatch, and says so. */
export function boxColorOf(scene: StoatScene, id: NodeId): { value: number; valueText: string; held?: string } {
  const index = colorIndexOf(scene, id);
  const shown = { value: index, valueText: index < 0 ? OUTSIDE : BOX_COLORS[index] };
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
      // The thumb's spoken value comes from the stop it is on, not a text of its own: a drag's draft keeps the thumb it
      // started from, so a fixed text would name the stored swatch until release.
      stops={COLOR_STOPS} showStops={false} stopLabels="none"
      thumbs={[{ value }]}
      disabled={held !== undefined}
      disabledReason={held}
      onInput={([thumb]) => {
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
      }}
      onCancel={() => preview.drop()}
    />
  );
}
