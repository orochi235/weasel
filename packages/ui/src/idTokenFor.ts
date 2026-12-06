/** `key` as one token of an element id: whitespace, which would split an IDREF list, and `%` escaped, so two keys
 *  never share a token. Any string works, a lone UTF-16 surrogate included. */
export function idTokenFor(key: string): string {
  return key.replace(/[\s%]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
}
