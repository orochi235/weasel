/**
 * Every field a Lottie file may give an animation, a layer, a transform or a shape item, and what
 * the import does with it. A field its interface in `json.ts` reads is `'read'` here or does not
 * compile; {@link checkKeys} reports the rest. A `lost` sentence follows the name of what holds it.
 */
import { getOwn, vocabulary, type KeyRule, type Vocabulary } from '@weasel-js/registry';
import type { ReadCtx } from './context';
import type {
  RawAnimation, RawAsset, RawEllipse, RawFill, RawGradientFill, RawGradientStroke, RawGroup, RawGroupTransform, RawLayer, RawPath, RawReadShape, RawRect,
  RawStar, RawStroke, RawTrim,
} from './json';

type Rules = Readonly<Record<string, KeyRule>>;
/** Rules that read every field of `T`. */
type Reads<T> = { readonly [K in keyof T]-?: 'read' } & Rules;

const INDEX = { inert: 'numbers it for expressions, which are reported where one is used' } as const;
const DOM = { inert: 'names the element lottie-web draws it in' } as const;
/** What After Effects writes on every item. */
const NAMED = { ty: 'read', mn: { inert: 'the name After Effects matches it by' }, ix: INDEX, cix: INDEX, ind: INDEX, cl: DOM, ln: DOM } as const;

const isZero = (v: string): boolean => v === '0';
const BLEND = { lost: 'blends in a mode other than normal, which the import does not carry; it is drawn normally', unless: isZero } as const;
const NO_BLEND = { inert: 'it paints nothing to blend' } as const;

const ITEM = { ...NAMED, nm: 'read', hd: 'read' } as const;
const SHAPE = { ...ITEM, bm: NO_BLEND } as const;
const PAINT = { ...ITEM, bm: BLEND } as const;
const LINE = {
  w: 'read', lc: 'read', lj: 'read', ml: 'read', d: 'read',
  ml2: { lost: 'moves its miter limit, which the import does not carry; it holds its first', unless: (v: string) => !v.includes('"a":1') },
} as const;
const GRADIENT = {
  o: 'read', g: 'read', s: 'read', e: 'read', h: 'read', t: 'read', a: { inert: 'turns the focus, which is reported where it is moved off the center' },
} as const;

/** Whether a property rests at 0 in every dimension, and never moves. */
const restsAtZero = (v: string): boolean => {
  const { a, k } = JSON.parse(v) as { a?: number; k?: unknown };
  return a !== 1 && [k].flat().every((n) => n === 0);
};
const TURN = { lost: 'turns in 3D, which the import draws flat', unless: restsAtZero } as const;

/** A group's `tr`, and a layer's `ks`, which holds the same less its type. */
export const TRANSFORM_KEYS = /* @__PURE__ */ vocabulary({
  ...NAMED, nm: { inert: 'a transform\'s name' }, hd: { inert: 'a transform is applied whether hidden or not' }, bm: NO_BLEND,
  a: 'read', p: 'read', s: 'read', r: 'read', rz: 'read', o: 'read', sk: 'read', sa: 'read', rx: TURN, ry: TURN, or: TURN,
} as const satisfies Reads<RawGroupTransform>);

/** A vocabulary for each type of shape item the import reads. */
export const SHAPE_KEYS = {
  gr: /* @__PURE__ */ vocabulary({ ...PAINT, it: 'read', np: { inert: 'counts its items' } } as const satisfies Reads<RawGroup>),
  sh: /* @__PURE__ */ vocabulary({ ...SHAPE, ks: 'read', d: { inert: 'a path runs as its vertices do' } } as const satisfies Reads<RawPath>),
  rc: /* @__PURE__ */ vocabulary({ ...SHAPE, d: 'read', p: 'read', s: 'read', r: 'read' } as const satisfies Reads<RawRect>),
  el: /* @__PURE__ */ vocabulary({ ...SHAPE, d: 'read', p: 'read', s: 'read' } as const satisfies Reads<RawEllipse>),
  sr: /* @__PURE__ */ vocabulary({
    ...SHAPE, d: 'read', sy: 'read', p: 'read', r: 'read', pt: 'read', or: 'read', ir: 'read', os: 'read', is: 'read',
  } as const satisfies Reads<RawStar>),
  fl: /* @__PURE__ */ vocabulary({
    ...PAINT, c: 'read', o: 'read', r: 'read', fillEnabled: { inert: 'lottie-web fills whatever it says' },
  } as const satisfies Reads<RawFill>),
  st: /* @__PURE__ */ vocabulary({
    ...PAINT, ...LINE, c: 'read', o: 'read', fillEnabled: { inert: 'lottie-web strokes whatever it says' },
  } as const satisfies Reads<RawStroke>),
  gf: /* @__PURE__ */ vocabulary({ ...PAINT, ...GRADIENT, r: 'read' } as const satisfies Reads<RawGradientFill>),
  gs: /* @__PURE__ */ vocabulary({ ...PAINT, ...GRADIENT, ...LINE } as const satisfies Reads<RawGradientStroke>),
  tm: /* @__PURE__ */ vocabulary({ ...SHAPE, s: 'read', e: 'read', o: 'read', m: 'read' } as const satisfies Reads<RawTrim>),
  tr: TRANSFORM_KEYS,
} satisfies { readonly [T in RawReadShape['ty']]: Vocabulary<Rules> };

const WITHOUT = 'which the import does not carry; it is drawn without';
const isEmptyList = (v: string): boolean => v === '[]';

/** A layer of any type the import draws. */
export const LAYER_KEYS = /* @__PURE__ */ vocabulary({
  ...NAMED, ind: 'read', nm: 'read', hd: 'read', parent: 'read', ks: 'read', ip: 'read', op: 'read', st: 'read', sr: 'read', td: 'read', hasMask: 'read',
  shapes: 'read', refId: 'read', w: 'read', h: 'read', tm: 'read', sc: 'read', sw: 'read', sh: 'read',
  masksProperties: { lost: `has masks, ${WITHOUT}`, unless: (v, get) => isEmptyList(v) || get('hasMask') !== 'true' },
  tt: { lost: `has a track matte, ${WITHOUT}`, unless: isZero },
  tp: { inert: 'names the layer a track matte, which is reported, is cut by' },
  ef: { lost: `has effects, ${WITHOUT}`, unless: isEmptyList },
  sy: { lost: `has layer styles, ${WITHOUT}`, unless: isEmptyList },
  ddd: { lost: 'is a 3D layer, which the import draws flat', unless: isZero },
  bm: BLEND,
  ao: 'read',
  ct: { inert: 'orders its transform and its masks, which are reported' },
  mb: { inert: 'motion blur, which no web player draws' },
  np: { inert: 'counts its items' },
  tg: DOM,
} as const satisfies Reads<RawLayer>);

/** A precomposition. */
export const ASSET_KEYS = /* @__PURE__ */ vocabulary({
  id: 'read', layers: 'read', nm: { inert: 'a layer names it by its id' }, mn: NAMED.mn, fr: { inert: 'it plays at the animation\'s rate' },
  xt: { inert: 'marks a composition nothing of which is drawn unless a layer names it' },
} as const satisfies Reads<RawAsset>);

const ABOUT = { inert: 'says what wrote the file' } as const;
const FOR_TEXT = { inert: 'only text layers use it, and each is reported' } as const;

/** The animation itself. */
export const ANIMATION_KEYS = /* @__PURE__ */ vocabulary({
  fr: 'read', ip: 'read', op: 'read', w: 'read', h: 'read', nm: 'read', layers: 'read', assets: 'read', markers: 'read',
  v: ABOUT, meta: ABOUT, metadata: ABOUT, props: ABOUT, tgs: ABOUT, mn: NAMED.mn, ddd: { inert: 'each 3D layer says so itself' },
  fonts: FOR_TEXT, chars: FOR_TEXT, mb: { inert: 'motion blur, which no web player draws' },
  slots: {
    lost: 'fills properties by slot, which the import does not; each is read with the value it holds itself', unless: (v) => v === '{}',
  },
} as const satisfies Reads<RawAnimation>);

const UNKNOWN = 'Lottie fields the import does not know were dropped';
/** `v` as JSON, most of them a 0 that `JSON.stringify` is slow to write. */
const jsonOf = (v: unknown): string => (typeof v === 'number' ? String(v) : JSON.stringify(v));

/** Reports each field of `item`, which `what` names, that `vocabulary` calls lost or does not name. A rule's `unless`
 *  reads values as JSON. */
export function checkKeys({ rules, silent }: Vocabulary<Rules>, item: object, what: string, ctx: ReadCtx): void {
  for (const key in item) {
    if (silent.has(key)) continue;
    const value = (item as Record<string, unknown>)[key];
    if (value === undefined || value === null) continue;
    const rule = getOwn(rules, key);
    if (rule === undefined) ctx.unread.list(UNKNOWN, key);
    else if (typeof rule === 'object' && 'lost' in rule) {
      const get = (k: string): string | undefined => {
        const beside = getOwn(item as Readonly<Record<string, unknown>>, k);
        return beside === undefined ? undefined : jsonOf(beside);
      };
      if (rule.unless?.(jsonOf(value), get) !== true) ctx.warn(`${what} ${rule.lost}`);
    }
  }
}
