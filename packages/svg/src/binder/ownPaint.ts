/** The paint a node has of its own under a color an animation paints it, for the animation to give back. */
import type { Paint } from '@weasel-js/paint';

type Data = Record<string, unknown>;
type Field = 'fill' | 'stroke';

/** Each paint {@link painted} made, and what it covers: the node's own paint, or with none, the whole of its field. */
const covered = new WeakMap<Paint, { paint: Paint } | { field: unknown }>();

const holderOf = (data: Data, field: Field): { paint?: Paint } | undefined => {
  const held = data[field];
  return typeof held === 'object' && held !== null ? held : undefined;
};

/** `data` with `paint` as its `field`'s, in what holds one there or else in `bare`. */
export function painted(data: Data, field: Field, paint: Paint, bare: object): Data {
  const holder = holderOf(data, field);
  const own = holder?.paint;
  covered.set(paint, (own && covered.get(own)) ?? (own ? { paint: own } : { field: data[field] }));
  return { ...data, [field]: { ...(holder ?? bare), paint } };
}

/** `data` with its own paint in `field` again, where {@link painted} covered it. */
export function unpainted(data: Data, field: Field): Data {
  const holder = holderOf(data, field);
  const own = holder?.paint && covered.get(holder.paint);
  if (!own) return data;
  if ('paint' in own) return { ...data, [field]: { ...holder, paint: own.paint } };
  const { [field]: _painted, ...rest } = data;
  return own.field === undefined ? rest : { ...rest, [field]: own.field };
}

/** `to`, made from `from` with its paints rebuilt, each covering what the one it was rebuilt from does. */
export function stillCovering<T extends Data>(from: Data, to: T): T {
  for (const field of ['fill', 'stroke'] as const) {
    const [was, now] = [holderOf(from, field)?.paint, holderOf(to, field)?.paint];
    const own = was && covered.get(was);
    if (own && now) covered.set(now, own);
  }
  return to;
}
