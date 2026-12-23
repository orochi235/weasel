/** `value` and every object under it frozen in place: mode definitions are shared by every reader of a registry,
 *  so one is changed by copying it, never in place. An object that arrives frozen is still walked, since
 *  `Object.freeze` leaves what it holds open to change. */
export function frozen<T extends object>(value: T): T {
  const seen = new Set<object>();
  const freeze = (o: object): void => {
    if (seen.has(o)) return;
    seen.add(o);
    for (const v of Object.values(o)) if (typeof v === 'object' && v !== null) freeze(v);
    Object.freeze(o);
  };
  freeze(value);
  return value;
}
