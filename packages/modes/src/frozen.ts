/** `value` and every object under it frozen in place: mode definitions are shared by every reader of a registry,
 *  so one is changed by copying it, never in place. */
export function frozen<T extends object>(value: T): T {
  for (const v of Object.values(value)) if (typeof v === 'object' && v !== null && !Object.isFrozen(v)) frozen(v);
  return Object.freeze(value);
}
