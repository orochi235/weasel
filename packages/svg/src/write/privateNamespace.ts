import { getOwn } from '@weasel-js/registry';
import { WEASEL_NS, WEASEL_NS_PREFIX } from '../read/svgTag';
import type { NamespaceMeta, NamespacedElement, NamespacedRef, SvgNode } from '../types';
import type { SerializeOptions } from './serializeOptions';

export function reservePrivateNamespace(
  nodes: SvgNode[], opts: SerializeOptions,
): { nodes: SvgNode[]; opts: SerializeOptions } {
  const namespaces = opts.namespaces;
  const uri = namespaces && getOwn(namespaces, WEASEL_NS_PREFIX);
  if (uri === undefined || uri === WEASEL_NS) return { nodes, opts };
  let index = 1;
  while (getOwn(namespaces!, WEASEL_NS_PREFIX + index) !== undefined) index++;
  const alias = WEASEL_NS_PREFIX + index;
  const prefix = (key: string): string => key === WEASEL_NS_PREFIX ? alias : key;
  const qualified = (key: string): string => key.startsWith(WEASEL_NS_PREFIX + ':')
    ? alias + key.slice(WEASEL_NS_PREFIX.length) : key;
  const ref = (piece: NamespacedRef): NamespacedRef => ({ ...piece, child: qualified(piece.child) });
  const element = (el: NamespacedElement): NamespacedElement => ({
    ...el,
    attrs: rekey(el.attrs, qualified, (value) => value),
    ...(el.children && { children: rekey(el.children, qualified, (list) => list.map(element)) }),
    ...(el.content && { content: el.content.map((piece) => 'text' in piece ? piece : ref(piece)) }),
  });
  const meta = (given: NamespaceMeta): NamespaceMeta => rekey(given, prefix, (bucket) => ({
    ...bucket,
    ...(bucket.elements && { elements: rekey(bucket.elements, (key) => key, (list) => list.map(element)) }),
    ...(bucket.content && { content: bucket.content.map(ref) }),
  }));
  const node = (given: SvgNode): SvgNode => {
    const mapped = given.meta ? { ...given, meta: meta(given.meta) } : given;
    return mapped.kind === 'group' ? { ...mapped, children: mapped.children.map(node) } : mapped;
  };
  return {
    nodes: nodes.map(node),
    opts: {
      ...opts,
      namespaces: rekey(namespaces!, prefix, (value) => value),
      ...(opts.documentMeta && { documentMeta: meta(opts.documentMeta) }),
    },
  };
}

function rekey<T, U>(
  values: Record<string, T>, keyOf: (key: string) => string, map: (value: T) => U,
): Record<string, U> {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [keyOf(key), map(value)]));
}
