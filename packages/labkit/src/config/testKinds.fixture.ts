// The leaf kinds labkit's tests give `f.custom`, declared as a lab declares its own.

import type { PrefValueBase } from '@weasel-js/prefs';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    ease: PrefValueBase<'ease', { steps: number } | string>;
    k: PrefValueBase<'k', string>;
    point: PrefValueBase<'point', { x: number }>;
    points: PrefValueBase<'points', number[]>;
    swatch: PrefValueBase<'swatch', number>;
    thing: PrefValueBase<'thing', number>;
    vec: PrefValueBase<'vec', number[]>;
    vector2: PrefValueBase<'vector2', { x: number; y: number }>;
    weights: PrefValueBase<'weights', Record<string, number>>;
  }
}
