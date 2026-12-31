import { useEffect, useMemo, useState } from 'react';
import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { Field } from '@weasel-js/ui/components/Field';
import { Slider } from '@weasel-js/ui/components/Slider';
import type { StoatData, StoatLayer } from './model';
import { BOX_COLORS, boxColorAvailability, boxWithColor, colorIndexOf } from './edits';

/** A slider stepping Start through `BOX_COLORS`. A drag previews the fill as a data override, leaving the document and
 *  its history alone; release records one Color entry, and a cancel drops the preview. While the drag runs, the thumb
 *  and what it says follow the swatch previewed, since the stored fill does not change until the release. A fill
 *  outside the palette sits below the first swatch. */
export function StartColor({ scene, id }: { scene: Scene<StoatData, StoatLayer>; id: NodeId }) {
  const preview = useMemo(() => scene.overrides.hold(), [scene]);
  useEffect(() => () => preview.drop(), [preview]);
  // The swatch a drag is previewing, which the thumb shows and says until the drag ends.
  const [previewing, setPreviewing] = useState<number | null>(null);
  const stop = () => {
    preview.drop();
    setPreviewing(null);
  };
  // The track's length comes from the stored fill, so it does not change mid-drag.
  const color = colorIndexOf(scene, id);
  const shown = previewing ?? color;
  const availability = boxColorAvailability(scene, id);
  return (
    <Field orientation="row" label="Start's color">
      <Slider
        className="stoat-color"
        min={color < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
        thumbs={[{ value: shown, valueText: (at: number) => BOX_COLORS[at] ?? 'Outside the palette' }]}
        disabled={availability !== true}
        disabledReason={availability === true ? undefined : availability}
        onInput={([thumb]) => {
          setPreviewing(thumb.value);
          const data = boxWithColor(scene, id, BOX_COLORS[thumb.value]);
          if (data?.role === 'box') {
            preview.show([[id, { data: (stored) => (stored?.role === 'box' ? { ...stored, fill: data.fill } : stored) }]]);
          } else {
            preview.drop();
          }
        }}
        onChange={([thumb]) => {
          const data = boxWithColor(scene, id, BOX_COLORS[thumb.value]);
          if (data) scene.batch('Color', () => scene.update(id, { data }));
          stop();
        }}
        onCancel={stop}
      />
    </Field>
  );
}
