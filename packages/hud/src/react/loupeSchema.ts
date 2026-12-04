import { pref, type PrefValuesOf } from '@weasel-js/prefs-schema';
import { LOUPE_COPY_ID, LOUPE_FACTOR_MAX, LOUPE_FACTOR_MIN, type LoupeMode } from '@weasel-js/loupe';

const mode = pref.enum<LoupeMode>('Mode', 'vector', ['vector', 'pixel'], {
  control: 'toggle',
  description: 'Vector redraws the canvas at the loupe\'s magnification; pixel enlarges the pixels on screen.',
});

const factor = pref.number('Magnification', 8, {
  min: LOUPE_FACTOR_MIN, max: LOUPE_FACTOR_MAX, step: 1, short: ['Zoom'], description: 'How many times the loupe enlarges what is under it.',
});

/** How the loupe magnifies and how far, as a prefs group to mount in an app's schema and keep across sessions. */
export const loupePrefsSchema = pref.group('Loupe', { mode, factor }, {
  description: 'The magnifier the loupe switch shows over the canvas.',
});

/** The values a {@link loupePrefsSchema} group holds. */
export type LoupePrefs = PrefValuesOf<typeof loupePrefsSchema>;

/** Shown only while the loupe is. */
const WHILE_ON = { showIf: { path: 'on' } } as const;

/** The loupe's controls: its switch, then while it shows, its mode and magnification, the color under it, and a
 *  button running `loupe.copy`. The host binds `on`, `mode`, `factor` and `color` to the loupe it owns. */
export const loupeControlsSchema = pref.group('Loupe', {
  on: pref.boolean('Loupe', false, { control: 'switch' }),
  mode: { ...mode, ...WHILE_ON },
  factor: { ...factor, ...WHILE_ON },
  color: pref.color('Color', '', { readout: true, ...WHILE_ON }),
  copy: pref.action(LOUPE_COPY_ID, {
    name: 'Copy',
    control: 'button',
    description: 'Copy the color under the loupe',
    enableIf: { path: 'color' },
    ...WHILE_ON,
  }),
});
