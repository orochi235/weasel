import { useEffect, useMemo } from 'react';
import type { NodeId, Scene } from '@weasel-js/core';
import { Field } from '@weasel-js/ui/components/Field';
import { Slider } from '@weasel-js/ui/components/Slider';
import type { StoatData } from './drawBox';
import { BOX_COLORS, boxColorAvailability, boxWithColor, colorIndexOf } from './edits';
import type { StoatLayer } from './Stoat';

/** A slider stepping Start through `BOX_COLORS`. A drag previews the fill as a data override, leaving the document and
 *  its history alone; release records one Color entry, and a cancel drops the preview. A fill outside the palette sits
 *  below the first swatch. */
export function StartColor({ scene, id }: { scene: Scene<StoatData, StoatLayer>; id: NodeId }) {
  const preview = useMemo(() => scene.overrides.hold(), [scene]);
  useEffect(() => () => preview.drop(), [preview]);

  const color = colorIndexOf(scene, id);
  const availability = boxColorAvailability(scene, id);
  return (
    <Field orientation="row" label="Start's color">
      <Slider
        className="stoat-color"
        min={color < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
        thumbs={[{ value: color, valueText: BOX_COLORS[color] ?? 'Outside the palette' }]}
        disabled={availability !== true}
        disabledReason={availability === true ? undefined : availability}
        onInput={([thumb]) => {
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
          preview.drop();
        }}
        onCancel={() => preview.drop()}
      />
    </Field>
  );
}
