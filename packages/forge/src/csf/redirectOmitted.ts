import { isPlainPrototype } from '@weasel-js/registry';
import { isMap, isSet } from '../protocol/messages';
import { copyWalkable, isBranch, type Walkable } from './unsentMark';

type Collection = Map<unknown, unknown> | Set<unknown>;

function isPlainCollection(value: unknown): value is Collection {
  if (!value || typeof value !== 'object' || !(isMap(value) || isSet(value))) return false;
  const prototype: object | null = Object.getPrototypeOf(value);
  return prototype !== null && isPlainPrototype(Object.getPrototypeOf(prototype)) && Reflect.ownKeys(value).length === 0;
}

function isTraversable(value: unknown): value is Walkable {
  if (isPlainCollection(value)) return true;
  if (!isBranch(value) || '$$typeof' in value) return false;
  if (Array.isArray(value) && !Array.isArray(Object.getPrototypeOf(value))) return false;
  return Reflect.ownKeys(value).every((key) =>
    typeof key === 'string' && (Object.prototype.propertyIsEnumerable.call(value, key) || key === 'length' && Array.isArray(value)),
  );
}

function members(value: Walkable): Iterable<unknown> {
  if (isMap(value)) return Array.from(value).flat();
  if (isSet(value)) return value;
  return Object.values(value);
}

/** Copies only containers on a path to a rebuilt object, including cycles. */
export function omittedResolver(rebuilt: (original: unknown) => object | undefined): (original: unknown) => unknown {
  const memo = new Map<Walkable, object>();
  const redirected = (value: unknown): object | undefined => rebuilt(value) ?? memo.get(value as Walkable);
  return (original) => {
    const direct = redirected(original);
    if (direct) return direct;
    if (!isPlainCollection(original)) return original;
    const parents = new Map<Walkable, Walkable[]>();
    const affected = new Set<Walkable>();
    const visit = (container: Walkable) => {
      for (const member of members(container)) {
        if (redirected(member)) affected.add(container);
        else if (isTraversable(member)) {
          const held = parents.get(member);
          if (held) held.push(container);
          else {
            parents.set(member, [container]);
            visit(member);
          }
        }
      }
    };
    parents.set(original, []);
    visit(original);
    for (const value of affected) for (const parent of parents.get(value) ?? []) affected.add(parent);
    const copy = (value: unknown): unknown => redirected(value) ?? (
      affected.has(value as Walkable)
        ? copyWalkable(value as Walkable, (key) => key, copy, (out) => memo.set(value as Walkable, out))
        : value
    );
    return copy(original);
  };
}
