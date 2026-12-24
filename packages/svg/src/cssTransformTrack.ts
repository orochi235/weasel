/**
 * A CSS `transform` animation's keyframes as one transform target's numbers. Each pair of
 * neighboring keyframes interpolates by its own schema (`cssTransformList`), so a target's value
 * holds a block for each schema its keyframes use, every block but the one in play left at its
 * identities, around the origin it turns about, and then a matrix shown where no keyframe is: the
 * element's own transform before the animation starts and after it ends. Its type,
 * `css:<schema>|<schema>…`, says how to read them, so the numbers lerp as a clip's keys do.
 */
import { multiply, type Affine } from '@weasel-js/geom';
import { decoded, encoded, isSchema, matrixOfList, neutralOf, schemaOf, widthOf, type TransformFn } from './cssTransformList';

const PREFIX = 'css:';
const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

const schemasOf = (type: string): string[] => type.slice(PREFIX.length).split('|');

/** Whether a transform target's type is one of these. */
export const isCssTransformType = (type: string): boolean => type.startsWith(PREFIX) && schemasOf(type).every(isSchema);

/** The matrix a value of `type` stands for. */
export function cssTransformMatrix(type: string, v: readonly number[]): Affine {
  let at = 2;
  let m: Affine = [1, 0, 0, 1, v[0], v[1]];
  for (const schema of schemasOf(type)) {
    m = multiply(m, decoded(schema, v, at));
    at += widthOf(schema);
  }
  m = multiply(m, [1, 0, 0, 1, -v[0], -v[1]]);
  return multiply(v.slice(at, at + 6) as unknown as Affine, m);
}

/** A value of `type` that shows `rest` and nothing else. */
export function cssTransformRest(type: string, rest: Affine): number[] {
  return [0, 0, ...schemasOf(type).flatMap(neutralOf), ...rest];
}

/** One keyframe of a transform: where it sits, the easing out of it, its list. */
export interface TransformStop<E> { offset: number; easing: E; fns: readonly TransformFn[] }

/** `fns` about `origin` as one matrix. */
export const aboutOrigin = (fns: readonly TransformFn[], origin: readonly [number, number]): Affine =>
  multiply(multiply([1, 0, 0, 1, origin[0], origin[1]], matrixOfList(fns)), [1, 0, 0, 1, -origin[0], -origin[1]]);

/**
 * `stops` as values of one type, turning about `origin`. A keyframe between two pairs that interpolate
 * by different schemas becomes two stops at its offset, the first ending the one pair and the second
 * starting the next. Null where a pair goes by a matrix that has no inverse.
 */
export function transformValuesOf<E>(
  stops: readonly TransformStop<E>[], origin: readonly [number, number],
): { type: string; stops: { offset: number; easing: E; value: number[] }[] } | null {
  const pairs = stops.length > 1 ? stops.slice(1).map((s, i) => [stops[i], s] as const) : [[stops[0], stops[0]] as const];
  const schemas = pairs.map(([a, b]) => schemaOf(a.fns, b.fns));
  const distinct = [...new Set(schemas)];
  const offsets = distinct.map((_s, i) => distinct.slice(0, i).reduce((n, s) => n + widthOf(s), 0));
  const neutral = distinct.flatMap(neutralOf);
  const value = (schema: string, numbers: number[]): number[] => {
    const v = [...neutral];
    const at = offsets[distinct.indexOf(schema)];
    v.splice(at, numbers.length, ...numbers);
    return [origin[0], origin[1], ...v, ...IDENTITY];
  };
  const out: { offset: number; easing: E; value: number[] }[] = [];
  for (let i = 0; i < pairs.length; i++) {
    const [a, b] = pairs[i];
    const from = encoded(a.fns, schemas[i]);
    const to = encoded(b.fns, schemas[i]);
    if (!from || !to) return null;
    if (i === 0 || schemas[i] !== schemas[i - 1]) out.push({ offset: a.offset, easing: a.easing, value: value(schemas[i], from) });
    out.push({ offset: b.offset, easing: b.easing, value: value(schemas[i], to) });
  }
  if (stops.length === 1) out.pop();
  return { type: PREFIX + distinct.join('|'), stops: out };
}

/** One type whose values can show whatever a value of any of `types` shows. */
export const commonTransformType = (types: readonly string[]): string => PREFIX + [...new Set(types.flatMap(schemasOf))].join('|');

/** `v`, a value of type `from`, as the value of type `into` that shows the same; `into` has each of `from`'s schemas. */
export function recastTransform(from: string, into: string, v: readonly number[]): number[] {
  const blocks = new Map<string, readonly number[]>();
  let at = 2;
  for (const schema of schemasOf(from)) blocks.set(schema, v.slice(at, at += widthOf(schema)));
  return [v[0], v[1], ...schemasOf(into).flatMap((schema) => blocks.get(schema) ?? neutralOf(schema)), ...v.slice(at)];
}
