/** The schema {@link CharacterOptions} draws: a control for each `StyledRun` styling field but `stroke`, `rotate`,
 *  and `lang`. */
import type { IconRef } from '@weasel-js/icons';
import type { PrefGroup } from '@weasel-js/prefs';
import { icon } from '../../../icons.gen';

/** Both script primitives are fractions of the inherited size, so both read
 *  as percentages. A tenth of a point shows because the field snaps the
 *  *displayed* value to its step, and a coarser one would render a
 *  superscript's 58.3% as 60% and commit that on the next edit. */
const PERCENT = { scale: 0.01, places: 1, suffix: '%' };

/** A run flag: on or off per character, drawn as one segment of a bar. */
const flag = (name: string, glyph: IconRef) =>
  ({
    kind: 'boolean',
    name,
    description: `${name} for the characters in the range.`,
    icon: glyph,
    control: 'toggle',
    default: false,
  }) as const;

/**
 * The character controls for a caret range — the character half of text
 * styling, against the node-level Character group a selection shows.
 *
 * Keyed by {@link StyledRun} field, so a host reads values out of a
 * `RangeStyle` and writes a `RunStylePatch` back with no name mapping of its
 * own. `script` is a preset over `baselineShift` and `fontScale`, so all three
 * are here and naming either primitive overrides that half. `noFill` is the one
 * key that is not a field: on, it is `fill: null`. A range's own outline
 * (`stroke`), glyph rotation (`rotate`), and language (`lang`) have no control
 * here; a host that edits them adds its own.
 */
export const CHARACTER_OPTIONS = {
  name: 'Text',
  description: 'Character styling for the selected range.',
  children: {
    bold: {
      ...flag('Bold', icon('core:bold')),
      pair: { with: ['italic', 'underline', 'strikethrough', 'overline'], label: 'Character style' },
    },
    italic: flag('Italic', icon('core:italic')),
    underline: flag('Underline', icon('core:underline')),
    strikethrough: flag('Strikethrough', icon('core:strikethrough')),
    overline: flag('Overline', icon('core:overline')),
    // Clearable: the two values are exclusive *and* absent is a third state,
    // so clicking the lit segment turns the script off.
    script: {
      kind: 'enum',
      name: 'Script',
      description: 'Raise or lower the range off the baseline, at a smaller size.',
      control: 'toggle',
      clearable: true,
      default: undefined,
      options: [
        { value: 'super', label: 'Superscript', icon: icon('core:superscript') },
        { value: 'sub', label: 'Subscript', icon: icon('core:subscript') },
      ],
    },
    textTransform: {
      kind: 'enum',
      name: 'Case',
      description: 'Draw the range in capitals, lowercase or title case. The text itself is unchanged.',
      control: 'toggle',
      default: 'none',
      options: [{ value: 'none', label: 'None', short: ['–'] }, { value: 'uppercase', label: 'Uppercase', short: ['AA'] }, { value: 'lowercase', label: 'Lowercase', short: ['aa'] }, { value: 'capitalize', label: 'Capitalize', short: ['Aa'] }],
    },
    fontVariantCaps: {
      kind: 'enum',
      name: 'Small caps',
      description: 'Draw lowercase letters in the range as smaller capitals. The text itself is unchanged.',
      control: 'toggle',
      default: 'normal',
      options: [{ value: 'normal', label: 'Normal', short: ['–'] }, { value: 'small-caps', label: 'Small caps', short: ['Sc'] }],
    },
    fontFamily: {
      kind: 'font-family',
      name: 'Font',
      description: 'Typeface for the range.',
      default: undefined,
    },
    // Listed from the weights the range's family has registered. Bold is a
    // preset over it: toggling Bold clears it, picking one clears Bold.
    fontWeight: {
      kind: 'font-weight',
      name: 'Weight',
      description: 'Weight of the range, from the faces its family has.',
      default: undefined,
    },
    // Size pins an absolute size and wins over Scale, the relative one: setting either clears the other
    // (`supersededKeys`), as Bold and Weight do.
    fontSize: { kind: 'number', name: 'Size', description: 'Type size.', min: 1, step: 1, default: 16 },
    letterSpacing: {
      kind: 'number',
      name: 'Tracking',
      // The typographic term, short enough for a strip; `name` stays the
      // accessible one.
      short: ['VA'],
      description: 'Space added between characters.',
      step: 0.1,
      default: 0,
    },
    baselineShift: {
      kind: 'number',
      name: 'Baseline shift',
      short: ['Shift'],
      description: 'Raise or lower the range, in ems of the inherited size.',
      step: 0.001,
      unit: PERCENT,
      default: 0,
    },
    fontScale: {
      kind: 'number',
      name: 'Scale',
      description: 'Size of the range against the inherited size.',
      min: 0.01,
      step: 0.001,
      unit: PERCENT,
      default: 1,
    },
    fill: {
      kind: 'color',
      name: 'Color',
      description: 'Ink for the range.',
      alpha: true,
      default: '#000000',
    },
    noFill: {
      kind: 'boolean',
      name: 'No fill',
      description: 'Draw the range with no fill.',
      icon: icon('paint-kinds:none'),
      control: 'toggle',
      default: false,
    },
  },
} satisfies PrefGroup;
