import { pref } from './index';
import type { Paint } from '@weasel-js/paint';
import type { PrefPaint, PrefValueOf } from './index';

type Same<A, B> = (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false;
const is = <T extends true>(): T | undefined => undefined;

// @ts-expect-error a type argument promises an `auto` that no options carry
pref.number<{ auto: { on: true } }>('Width', 10);
const _auto = pref.number('Width', 10, { auto: { on: true } });
is<Same<PrefValueOf<typeof _auto>, number | undefined>>();
is<Same<PrefValueOf<ReturnType<typeof pref.number>>, number>>();

const clearable = { description: 'Line width', clearable: true } as const;
// @ts-expect-error a builder's leaf has a default, so it is never clearable
pref.number('Width', 2, clearable);
// @ts-expect-error nor is an enum
pref.enum('Mode', 'a', ['a', 'b'], clearable);
// @ts-expect-error nor a ramp
pref.ramp('Colors', 'warm', { warm: ['#f00', '#ff0'] }, clearable);

type Style = 'normal' | 'italic';
const write = (v: Style): 0 | 1 => (v === 'italic' ? 1 : 0);
const encoding = { read: (): Style => 'normal', write };
// @ts-expect-error with the option type given, what `write` stores cannot be read from the call
pref.enum<Style>('Style', 'normal', ['normal', 'italic'], { encoding });
const _style = pref.enum('Style', 'normal', ['normal', 'italic'], { encoding });
is<Same<PrefValueOf<typeof _style>, 0 | 1 | undefined>>();
const _inline = pref.enum('Style', 'normal', ['normal', 'italic'], { encoding: { read: () => 'normal', write: (v) => (v === 'italic' ? 1 : 0) } });
is<Same<PrefValueOf<typeof _inline>, 0 | 1 | undefined>>();
const _named = pref.enum<Style>('Style', 'normal', ['normal', 'italic'], { description: 'Slant' });
is<Same<PrefValueOf<typeof _named>, Style>>();
const _ramp = pref.ramp('Colors', 'warm', { warm: ['#f00', '#ff0'] }, { encoding: { read: () => 'warm', write: () => 7 } });
is<Same<PrefValueOf<typeof _ramp>, number | undefined>>();
const _plain = pref.enum('Style', 'normal', ['normal', 'italic'], { encoding: { read: () => 'normal', write: () => 7 } });
is<Same<PrefValueOf<typeof _plain>, number | undefined>>();

const stops = [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }];
const paintLeaf = (def: PrefPaint['default']): PrefPaint => ({ kind: 'paint', name: 'Fill', description: '', default: def });
paintLeaf({ color: '#cc8844' });
paintLeaf({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops, units: 'bounds' });
paintLeaf(null);
// @ts-expect-error a color alone is no paint
paintLeaf('#cc8844');
is<Same<PrefValueOf<PrefPaint>, Paint | null>>();

const _optionalEncoding = (opts: { encoding?: typeof encoding }) => pref.enum('Style', 'normal', ['normal', 'italic'], opts);
is<Same<PrefValueOf<ReturnType<typeof _optionalEncoding>>, Style | 0 | 1 | undefined>>();
const _optionalAuto = (opts: { auto?: { on: true } }) => pref.number('Width', 10, opts);
is<Same<PrefValueOf<ReturnType<typeof _optionalAuto>>, number | undefined>>();
