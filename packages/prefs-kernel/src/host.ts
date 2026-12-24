// The types a layer above names for the fields this package carries and never reads.

import type { PrefHostTypes } from './index';

type Slot<K extends string> = PrefHostTypes extends Record<K, infer T> ? T : unknown;

/** What names a glyph: `icon` in {@link PrefHostTypes}. */
export type PrefIcon = Slot<'icon'>;
/** The color ramp an enum option stands for: `ramp` in {@link PrefHostTypes}. */
export type PrefRamp = Slot<'ramp'>;
/** How a number shows, speaks and reads back: `display` in {@link PrefHostTypes}. */
export type PrefDisplay = Slot<'display'>;
/** The word a number shows for infinity: `infinity` in {@link PrefHostTypes}. */
export type PrefInfinityText = Slot<'infinity'>;
