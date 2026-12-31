import { useEffect, useMemo, useState } from 'react';
import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { Field } from '@weasel-js/ui/components/Field';
import { Slider } from '@weasel-js/ui/components/Slider';
import { BOX_COLORS, boxColorAvailability, boxWithColor, colorIndexOf } from './edits';
import type { StoatData, StoatLayer } from '../09-actions/model';

type StoatScene = Scene<StoatData, StoatLayer>;

/** The palette control for Start: a drag previews its fill as an override and records one Color entry on release. */
export function StartColor({ scene, id }: { scene: StoatScene; id: NodeId }) {
  const preview = useMemo(() => scene.overrides.hold(), [scene]);
  useEffect(() => () => preview.drop(), [preview]);
  // The stop a drag is on, which the thumb shows and speaks while the document keeps the stored fill.
  const [previewing, setPreviewing] = useState<number | null>(null);

  const index = colorIndexOf(scene, id);
  const availability = boxColorAvailability(scene, id);
  const description = index < 0 ? 'Outside the palette' : BOX_COLORS[index];
  // An off-palette fill sits at -1, so the first swatch is a change from it; -1 itself names no color.
  const colorAt = (value: number) => (value < 0 ? undefined : BOX_COLORS[value]);
  return (
    <Field orientation="row" label="Start's color">
      <Slider
        className="stoat-color"
        min={index < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
        thumbs={[{ value: previewing ?? index, valueText: availability === true ? (at: number) => BOX_COLORS[at] ?? 'Outside the palette' : availability }]}
        disabled={availability !== true}
        disabledReason={availability === true ? undefined : availability}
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
      {availability === true && index < 0 && <span>{description}</span>}
    </Field>
  );
}
