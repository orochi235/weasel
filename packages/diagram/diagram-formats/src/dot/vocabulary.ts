/**
 * The DOT attributes a diagram is read from, for each thing an attribute can be set on. A key named here as `'read'` is
 * one {@link DotReader} and `readDot` can ask for; any other set to something is reported.
 */
import { bagOf, readsKey, vocabulary, type Bag, type KeyRule, type KeyedBag, type Vocabulary, type Warnings } from '@weasel-js/registry';
import type { DotValue } from './parse';
import { OUTLINE_ATTR } from './values';

/** The attributes of one thing as its statements set them, its scope's defaults under them. */
export type RawAttrs = Map<string, DotValue>;
/** Attributes readable by the keys `K` alone. */
export type Attrs<K extends string> = KeyedBag<K, DotValue>;

const XDOT = { inert: 'the drawing Graphviz made of the attributes beside it' } as const;
/** What Graphviz writes into a graph it has laid out, and notes for whoever reads the source. */
const SILENT = {
  comment: { inert: 'a note in the source' },
  _draw_: XDOT, _ldraw_: XDOT, _hdraw_: XDOT, _tdraw_: XDOT, _hldraw_: XDOT, _tldraw_: XDOT,
} as const;
const LABEL_SIZE = { inert: 'the size Graphviz measured a label at' } as const;
/** A cluster's look, which a graph or plain subgraph passes down to the clusters in it. */
const CLUSTER_LOOK = {
  style: 'read', color: 'read', fillcolor: 'read', pencolor: 'read', fontcolor: 'read', penwidth: 'read', colorscheme: 'read',
} as const;

/** Graphviz reads an attribute set to `""` as its default. */
const unset = (value: string) => value === '';

export const CLUSTER_KEYS = vocabulary({ ...SILENT, ...CLUSTER_LOOK, label: 'read', bgcolor: 'read', cluster: 'read', lwidth: LABEL_SIZE, lheight: LABEL_SIZE }, { unset });
/** A root's `bgcolor` is the canvas's, which a page does not draw and {@link DotReader} passes to no cluster. */
export const ROOT_KEYS = vocabulary({
  ...SILENT, ...CLUSTER_LOOK, label: 'read', rankdir: 'read', bb: 'read', cluster: 'read', lwidth: LABEL_SIZE, lheight: LABEL_SIZE,
  xdotversion: XDOT, compound: { inert: 'lets an edge end at a cluster, where its lhead or ltail, which are reported, names one' }, charset: { inert: 'how the file\'s bytes were decoded, which is done by now' },
}, { unset });
/** A subgraph that is no cluster draws nothing itself. */
export const PLAIN_KEYS = vocabulary({ ...SILENT, ...CLUSTER_LOOK, label: 'read', bgcolor: 'read', cluster: 'read' }, { unset });

/** Whether `key` on the graph, or on a subgraph that is no cluster, draws only the clusters that take it. */
export const passedDown = (kind: 'root' | 'plain', key: string): boolean =>
  readsKey(CLUSTER_KEYS, key) && key !== 'cluster' && (kind === 'plain' || (key !== 'label' && key !== 'bgcolor'));
export const NODE_KEYS = vocabulary({
  ...SILENT, [OUTLINE_ATTR]: 'read', label: 'read', shape: 'read', style: 'read', color: 'read', fillcolor: 'read', fontcolor: 'read', colorscheme: 'read',
  penwidth: 'read', width: 'read', height: 'read', pos: 'read', regular: 'read', peripheries: 'read',
}, { unset });
export const EDGE_KEYS = vocabulary({
  ...SILENT, label: 'read', taillabel: 'read', headlabel: 'read', color: 'read', fontcolor: 'read', colorscheme: 'read', penwidth: 'read', style: 'read',
  dir: 'read', arrowhead: 'read', arrowtail: 'read', tailport: 'read', headport: 'read',
}, { unset });

type Rules<V> = V extends Vocabulary<infer R> ? R : never;
export type RootAttrs = Bag<Rules<typeof ROOT_KEYS>, DotValue>;
export type ClusterAttrs = Bag<Rules<typeof CLUSTER_KEYS>, DotValue>;
export type NodeAttrs = Bag<Rules<typeof NODE_KEYS>, DotValue>;
export type EdgeAttrs = Bag<Rules<typeof EDGE_KEYS>, DotValue>;

/** The one sentence naming every attribute a diagram has no place for. */
export const NOT_HELD = 'DOT attributes a diagram does not hold were dropped';

/** `attrs` as `keys` lets them be read, each one it drops reported. */
export const attrsOf = <R extends Readonly<Record<string, KeyRule>>>(
  keys: Vocabulary<R>, attrs: Iterable<readonly [string, DotValue]>, warnings: Warnings,
): Bag<R, DotValue> => bagOf(keys, attrs, (v) => v.value, warnings, NOT_HELD);

/** An attribute's text. */
export const str = <K extends string>(attrs: Attrs<NoInfer<K>>, key: K): string | undefined => attrs.get(key)?.value;
