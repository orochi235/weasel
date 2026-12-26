/**
 * A shaft the serializer cut back for its heads keeps the path as authored in `wzl:d`, and stamps the
 * `d` it wrote in `wzl:cut` so the parser can tell whether another editor has changed `d` since.
 */
import { shortHash } from '../references/markerDefs';

/** A short digest of a written `d`, blind to leading and trailing space. */
export const cutStamp = (d: string): string => shortHash(d.trim());
