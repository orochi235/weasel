import { CSS_LENGTH_UNITS, unit } from '@weasel-js/quantity';
import { UnitField } from '@weasel-js/ui/components/NumberField';

/** How the spacing shows, `20px`, and how typed text reads: a number of pixels, or a length in one of CSS's
 *  absolute units typed with its unit, `0.25in` or `5mm`, converted to pixels by how many pixels each unit holds. A world unit is a
 *  pixel at 100%, so the pixels are world units. */
const SPACING_DISPLAY = unit('px', { places: 1, accepts: CSS_LENGTH_UNITS });

/** The grid's spacing in the kit's `UnitField`, which shows its value through the display and reads typed text
 *  back through it. What is typed is written on Enter or on leaving the field, never while typing rests, so one
 *  edit is one entry in the history; text that does not read as a length is dropped. */
export function GridField({ spacing, onSpacing }: { spacing: number; onSpacing: (next: number) => void }) {
  return (
    <UnitField
      label="Grid" orientation="row" width="fit"
      value={spacing} minValue={1} display={SPACING_DISPLAY}
      settleWhenIdle={false}
      onChange={onSpacing}
    />
  );
}
