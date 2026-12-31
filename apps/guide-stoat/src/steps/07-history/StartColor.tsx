import { useEffect, useMemo, useState } from 'react';
import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { Field } from '@weasel-js/ui/components/Field';
import { Slider } from '@weasel-js/ui/components/Slider';
import type { StoatData, StoatLayer } from '../05-tree/model';
import { BOX_COLORS, boxWithColor, canSetBoxColor, colorIndexOf, setBoxColor } from './edits';

/** The palette slider for Start. A drag shows its fill as an override, leaving the document and its history alone;
 *  release records one Color entry, and a cancel drops the preview. */
export function StartColor({ scene, id }: { scene: Scene<StoatData, StoatLayer>; id: NodeId }) {
  const preview = useMemo(() => scene.overrides.hold(), [scene]);
  useEffect(() => () => preview.drop(), [preview]);
  // The stop a drag is on, which the thumb shows and speaks while the document keeps the stored fill.
  const [previewing, setPreviewing] = useState<number | null>(null);

  // A fill outside the palette sits at -1, a stop below the first color.
  const index = colorIndexOf(scene, id);
  const available = canSetBoxColor(scene, id);
  return (
    <Field orientation="row" label="Start's color">
      <Slider
        className="stoat-color"
        min={index < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
        thumbs={[{ value: previewing ?? index, valueText: (at: number) => BOX_COLORS[at] ?? 'Outside the palette' }]}
        disabled={!available}
        disabledReason={available ? undefined : 'Start is locked'}
        onInput={([thumb]) => {
          setPreviewing(thumb.value);
          // The stop below the palette names no color, so it shows the stored fill again.
          const data = boxWithColor(scene, id, BOX_COLORS[thumb.value]);
          if (data?.role === 'box') {
            preview.show([[id, { data: (stored) => (stored.role === 'box' ? { ...stored, fill: data.fill } : stored) }]]);
          } else {
            preview.drop();
          }
        }}
        onChange={([thumb]) => {
          setBoxColor(scene, id, BOX_COLORS[thumb.value]);
          preview.drop();
          setPreviewing(null);
        }}
        onCancel={() => {
          preview.drop();
          setPreviewing(null);
        }}
      />
    </Field>
  );
}
