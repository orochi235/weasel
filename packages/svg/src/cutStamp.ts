/**
 * A shaft the serializer cut back for its heads keeps the path as authored in `wzl:d`, and stamps the
 * `d` it wrote in `wzl:cut` so the parser can tell whether another editor has changed `d` since.
 */

/** A short digest of a written `d` (FNV-1a, 32 bits, in hex), blind to leading and trailing space. */
export function cutStamp(d: string): string {
  let h = 0x811c9dc5;
  const s = d.trim();
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
