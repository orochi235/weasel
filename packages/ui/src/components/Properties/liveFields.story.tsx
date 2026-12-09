import { useState } from 'react';
import { PropertyField } from '@weasel-js/ui/components/Properties';

/**
 * Fields for stories that show a layout rather than a value: each keeps its own
 * edits, so the sample still responds. Not a stories file — the name has no
 * .stories. suffix, so the story glob skips it.
 */
export function LiveColor({ label, initial }: { label: string; initial: string }) {
  const [value, setValue] = useState(initial);
  return <PropertyField kind="color" label={label} value={value} onChange={setValue} />;
}

/** A slider from `min` to `max` that keeps its own value; see {@link LiveColor}. */
export function LiveSlider({ label, initial, min, max }: { label: string; initial: number; min: number; max: number }) {
  const [value, setValue] = useState(initial);
  return <PropertyField kind="number" control="slider" label={label} value={value} min={min} max={max} onChange={setValue} />;
}
