/** What a value of `undefined` is stored as: setting a record to `undefined` deletes it, which would bring back
 *  `initial`. JSON-safe, so every adapter keeps it. */
const UNDEFINED_KEY = '@labkit/undefined';

/** `value` as a record holds it. */
export const encoded = (value: unknown): unknown =>
  value === undefined ? { [UNDEFINED_KEY]: true } : value;

/** The value a record's `stored` stands for. */
export const decoded = (stored: unknown): unknown =>
  typeof stored === 'object' &&
  stored !== null &&
  !Array.isArray(stored) &&
  Object.keys(stored).length === 1 &&
  (stored as Record<string, unknown>)[UNDEFINED_KEY] === true
    ? undefined
    : stored;
