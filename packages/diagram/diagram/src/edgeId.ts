import type { DataEdge } from './dataTypes';

/** A part of an edge id with its separators, and the `/` sub-specs append
 *  after one, escaped by a backslash. */
const idPart = (s: string) => s.replace(/[\\.>:/]/g, '\\$&');

export const GENERATED_EDGE_ID_PREFIX = 'edge:';

/** The scene node id `diagramScene` gives an edge: its `id` when set, else one
 *  built from its ends, ports, label and end labels. Two edges differing in any
 *  of those get different ids, an empty port or label included: a `.`, `>`,
 *  `:`, `/` or `\` in one of them is escaped with a backslash. The label
 *  follows a `:`, the `from` end label a `:.` and the `to` end label a `:>`,
 *  which no escaped text can begin with, so the three never read as each
 *  other. An edge with no end labels, or empty ones, which draw nothing, gets
 *  the id it had before they counted. */
export const edgeIdOf = (e: DataEdge) => {
  if (e.id !== undefined) return e.id;
  const part = (mark: string, p: string | undefined) => (p === undefined ? '' : `${mark}${idPart(p)}`);
  // An empty end label draws nothing (`edgeSpecs`), so it is no end label here either.
  const end = (mark: string, text: string | undefined) => part(mark, text === '' ? undefined : text);
  return `${GENERATED_EDGE_ID_PREFIX}${idPart(e.from)}${part('.', e.fromPort)}->${idPart(e.to)}${part('.', e.toPort)}${part(':', e.label)}`
    + `${end(':.', e.endLabels?.from)}${end(':>', e.endLabels?.to)}`;
};
