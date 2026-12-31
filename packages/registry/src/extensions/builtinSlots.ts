const mapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!;
const setSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!;

function hasSlot(value: object, read: (this: object) => unknown): boolean {
  try {
    read.call(value);
    return true;
  } catch {
    return false;
  }
}

/** Whether `value` is a `Map`, from any realm. */
export const isMap = (value: object): value is Map<unknown, unknown> => hasSlot(value, mapSize);
/** Whether `value` is a `Set`, from any realm. */
export const isSet = (value: object): value is Set<unknown> => hasSlot(value, setSize);

const readBoxes: readonly ((this: object) => number | string | boolean | bigint)[] = [
  Number.prototype.valueOf, String.prototype.valueOf, Boolean.prototype.valueOf, BigInt.prototype.valueOf,
];

/** Read a boxed primitive through its built-in slot, across realms. */
export function unboxPrimitive(value: object): number | string | boolean | bigint | undefined {
  for (const read of readBoxes) {
    try {
      return read.call(value);
    } catch {
      // This wrapper does not have the slot this method reads.
    }
  }
  return undefined;
}
