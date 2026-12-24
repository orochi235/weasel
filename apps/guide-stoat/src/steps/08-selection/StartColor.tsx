import { useRef, useState } from 'react';
import type { NodeId, Scene } from '@weasel-js/core';
import { Field } from '@weasel-js/ui/components/Field';
import { Slider } from '@weasel-js/ui/components/Slider';
import type { StoatData } from './drawBox';
import { BOX_COLORS, canSetBoxColor, colorIndexOf, setBoxColor } from './edits';
import type { StoatLayer } from './Stoat';

/** The palette control for Start. Each move of a drag folds into one Color entry, and the drag's end seals it, so the
 *  next drag starts its own; a canceled drag takes its entry back. */
export function StartColor({ scene, id }: { scene: Scene<StoatData, StoatLayer>; id: NodeId }) {
  // The entry this drag opened, once it has written one.
  const entry = useRef<number | null>(null);
  const newest = () => scene.history.entries().undo.at(-1)?.id ?? null;
  // A fill outside the palette sits at -1, a stop below the first color. A drag keeps the scale it began with.
  const index = colorIndexOf(scene, id);
  const [heldMin, setHeldMin] = useState(0);
  const available = canSetBoxColor(scene, id);
  const close = () => {
    entry.current = null;
    setHeldMin(0);
    scene.history.seal();
  };
  return (
    <Field orientation="row" label="Start's color">
      <Slider
        className="stoat-color"
        min={index < 0 ? -1 : heldMin} max={BOX_COLORS.length - 1} step={1}
        thumbs={[{ value: index, valueText: index < 0 ? 'Outside the palette' : BOX_COLORS[index] }]}
        disabled={!available}
        disabledReason={available ? undefined : 'Start is locked'}
        onInput={([thumb]) => {
          const before = newest();
          // An edit made since the drag's own, such as a lock, ends what the drag can write.
          if (thumb.value < 0 || (entry.current !== null && entry.current !== before)) return;
          if (index < 0) setHeldMin(-1);
          setBoxColor(scene, id, BOX_COLORS[thumb.value]);
          if (newest() !== before) entry.current = newest();
        }}
        onChange={close}
        onCancel={() => {
          if (entry.current !== null && entry.current === newest()) {
            scene.undo();
            scene.history.dropRedo();
          }
          close();
        }}
      />
    </Field>
  );
}
