import { useRef } from 'react';
import type { NodeId, Scene } from '@weasel-js/core';
import { Field } from '@weasel-js/ui/components/Field';
import { Slider } from '@weasel-js/ui/components/Slider';
import { BOX_COLORS, colorIndexOf, setBoxColor } from './edits';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

type StoatScene = Scene<StoatData, StoatLayer>;

/** The palette control for Start, with one history entry per completed edit. */
export function StartColor({ scene, id }: { scene: StoatScene; id: NodeId }) {
  const entry = useRef<string | undefined>(undefined);
  const currentEntry = () => {
    const index = scene.historyIndex();
    return index > 0 ? scene.historyEntries().at(index - 1)?.id : undefined;
  };
  const finish = () => {
    entry.current = undefined;
    scene.history.seal();
  };
  const data = scene.get(id)?.data;
  const disabledReason = data?.role !== 'box' ? 'Start is unavailable' : scene.isLocked(id) ? 'Start is locked' : undefined;
  const index = colorIndexOf(scene, id);
  const description = index < 0 ? 'Outside the palette' : BOX_COLORS.at(index);
  return (
    <Field orientation="row" label="Start's color">
      <Slider
        className="stoat-color"
        min={0} max={BOX_COLORS.length - 1} step={1}
        thumbs={[{ value: Math.max(index, 0), valueText: data?.role === 'box' ? description : disabledReason }]}
        disabled={disabledReason !== undefined}
        disabledReason={disabledReason}
        onInput={([thumb]) => {
          const color = BOX_COLORS.at(thumb.value);
          if (!color || thumb.value === colorIndexOf(scene, id)) return;
          if (entry.current === undefined) scene.history.seal();
          const previous = currentEntry();
          setBoxColor(scene, id, color);
          const next = currentEntry();
          if (next !== previous) entry.current = next;
        }}
        onChange={finish}
        onCancel={() => {
          if (entry.current !== undefined && currentEntry() === entry.current) scene.undo();
          finish();
        }}
      />
      {data?.role === 'box' && index < 0 && <span>{description}</span>}
    </Field>
  );
}
