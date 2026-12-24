import { useRef } from 'react';
import type { NodeId, Scene } from '@weasel-js/core';
import { Slider } from '@weasel-js/ui/components/Slider';
import type { StoatData } from './drawBox';
import { BOX_COLORS, colorIndexOf, setBoxColor } from './edits';
import type { StoatLayer } from './Stoat';

type StoatScene = Scene<StoatData, StoatLayer>;

/** What the color slider shows for a box, read from the box each render: the swatch, what it says, and why it is
 *  held, if it is. A fill outside the palette sits on the first swatch and says so. */
export function boxColorOf(scene: StoatScene, id: NodeId): { value: number; valueText: string; held?: string } {
  const index = colorIndexOf(scene, id);
  const shown = { value: Math.max(index, 0), valueText: index < 0 ? 'A fill outside the palette' : BOX_COLORS[index] };
  if (scene.get(id) === undefined) return { ...shown, held: 'The box is gone' };
  return scene.isLocked(id) ? { ...shown, held: 'The box is locked' } : shown;
}

/**
 * A slider stepping a box through `BOX_COLORS`. Each move of a drag folds into one Color entry and the drag's end
 * seals it, so the next drag starts its own; a canceled drag takes its entry back.
 */
export function BoxColorSlider({ scene, id }: { scene: StoatScene; id: NodeId }) {
  // The entry this edit opened, while it is open: undefined before its first write, null if that write opened none.
  const open = useRef<number | null | undefined>(undefined);
  const { value, valueText, held } = boxColorOf(scene, id);
  const newest = () => scene.history.entries().undo.at(-1)?.id ?? null;
  const close = () => {
    open.current = undefined;
    scene.history.seal();
  };
  return (
    <Slider
      className="stoat-color"
      min={0} max={BOX_COLORS.length - 1} step={1}
      thumbs={[{ value, valueText }]}
      disabled={held !== undefined}
      disabledReason={held}
      onInput={([thumb]) => {
        const before = open.current === undefined ? newest() : undefined;
        if (typeof open.current === 'number' && newest() !== open.current) return;
        setBoxColor(scene, id, BOX_COLORS[thumb.value]);
        if (before !== undefined) open.current = newest() === before ? null : newest();
      }}
      onChange={close}
      onCancel={() => {
        // Only while the drag's entry is still the newest: an edit made since, such as a lock, is left alone.
        if (typeof open.current === 'number' && newest() === open.current) {
          scene.undo();
          scene.history.dropRedo();
        }
        close();
      }}
    />
  );
}
