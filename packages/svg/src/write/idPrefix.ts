/** A prefix an XML id and an unquoted `url(#…)` hold as written: a letter or `_`, then letters, digits, `_`, `-`, or `.`. */
const ID_PREFIX = /^[A-Za-z_][\w.-]*$/;

/** `idPrefix`, or `''`; throws a `RangeError` for one an id cannot begin with as written. */
export function idPrefixOf(idPrefix: string | undefined): string {
  const prefix = idPrefix ?? '';
  if (prefix !== '' && !ID_PREFIX.test(prefix)) {
    throw new RangeError(`serializeSvg: idPrefix "${prefix}" must start with a letter or _, then hold only letters, digits, _, - and .`);
  }
  return prefix;
}
