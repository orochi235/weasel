import type { QualifiedIconName } from './index.ts';

declare const brand: unique symbol;

/** A qualified icon name (`namespace:name`) that came from `icon()` or `toIconRef`. */
export type IconRef = string & { readonly [brand]: 'IconRef' };

const QUALIFIED = /^([^:\s]+):([^:\s]+)$/;

/** `name` in `namespace`, unless it already names one; `undefined` when neither reads as a qualified ref. */
export function refFor(namespace: string, name: string): string | undefined {
  if (QUALIFIED.test(name)) return name;
  const ref = `${namespace}:${name}`;
  return QUALIFIED.test(ref) ? ref : undefined;
}

/** `name` in `namespace`, unless it already names one. A `TypeError` when neither reads as a qualified ref. */
export function qualify(namespace: string, name: string): string {
  const ref = refFor(namespace, name);
  if (ref === undefined) throw new TypeError(`"${name}" in namespace "${namespace}" is not an icon name`);
  return ref;
}

/** The two halves of a qualified ref, or `undefined` for anything else. */
export function splitIconRef(ref: string): { namespace: string; name: string } | undefined {
  const m = QUALIFIED.exec(ref);
  return m ? { namespace: m[1]!, name: m[2]! } : undefined;
}

/** A string read at run time (a schema loaded as JSON) as a ref, when it is qualified. */
export function toIconRef(value: string | undefined): IconRef | undefined {
  return value !== undefined && QUALIFIED.test(value) ? (value as IconRef) : undefined;
}

/** A package's `icon()`: bare names resolve in `namespace` only. Generated into each package's `icons.gen.ts`. */
export function scopedIcon<Own extends string>(namespace: string) {
  return (name: Own | QualifiedIconName): IconRef => qualify(namespace, name) as IconRef;
}
