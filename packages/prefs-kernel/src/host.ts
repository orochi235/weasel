// The types a layer above names for the fields this package carries and never reads.

import type { PrefHostTypes } from './index';

/** What names a glyph: `icon` in {@link PrefHostTypes}. */
export type PrefIcon = PrefHostTypes extends { icon: infer T } ? T : unknown;
/** The color ramp an enum option stands for: `ramp` in {@link PrefHostTypes}. */
export type PrefRamp = PrefHostTypes extends { ramp: infer T } ? T : unknown;
/** How a number shows, speaks and reads back: `display` in {@link PrefHostTypes}. */
export type PrefDisplay = PrefHostTypes extends { display: infer T } ? T : unknown;
/** The word a number shows for infinity: `infinity` in {@link PrefHostTypes}. */
export type PrefInfinityText = PrefHostTypes extends { infinity: infer T } ? T : unknown;
