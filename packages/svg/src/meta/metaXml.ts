/** Writing the attributes and elements a node keeps for declared namespaces. */

import { getOwn, escapeAttr, escapeText } from '@weasel-js/registry';

import type { NamespaceMeta, NamespacedContent, NamespacedElement, NamespacedRef } from '../types';

/** Whether `prefix` is bound in the document written: one of `namespaces`, or `xml`, which is always bound. */
function isBound(prefix: string, namespaces: Record<string, string>): boolean {
  return prefix === 'xml' || getOwn(namespaces, prefix) != null;
}

/** `el` as XML, leaving out any attribute or element inside it whose prefix `namespaces` does not
 *  declare, since a parser refuses a document using an unbound prefix. */
function namespacedElementXml(
  prefix: string, localName: string, el: NamespacedElement, namespaces: Record<string, string>,
): string {
  const attrs: string[] = [];
  for (const [name, value] of Object.entries(el.attrs)) {
    const colon = name.indexOf(':');
    if (colon >= 0 && !isBound(name.slice(0, colon), namespaces)) continue;
    attrs.push(`${name}="${escapeAttr(value)}"`);
  }
  const head = attrs.length > 0 ? `<${prefix}:${localName} ${attrs.join(' ')}>` : `<${prefix}:${localName}>`;
  const child = (key: string, one: NamespacedElement): string => {
    const colon = key.indexOf(':');
    const [childPrefix, childLocal] = colon < 0 ? [prefix, key] : [key.slice(0, colon), key.slice(colon + 1)];
    return isBound(childPrefix, namespaces) ? namespacedElementXml(childPrefix, childLocal, one, namespaces) : '';
  };
  let body = '';
  if (el.content) body = contentXml(el.content, el.children, child);
  else if (el.children) {
    for (const [key, list] of Object.entries(el.children)) for (const one of list) body += child(key, one);
  } else if (el.text != null) {
    body = escapeText(el.text);
  }
  return `${head}${body}</${prefix}:${localName}>`;
}

/** `content` as XML: its text escaped, and each element it references in `children` written by `child`. */
function contentXml(
  content: readonly NamespacedContent[], children: Record<string, NamespacedElement[]> | undefined,
  child: (key: string, el: NamespacedElement) => string,
): string {
  let out = '';
  for (const piece of content) {
    if ('text' in piece) out += escapeText(piece.text);
    else {
      const el = children && getOwn(children, piece.child)?.[piece.index];
      if (el) out += child(piece.child, el);
    }
  }
  return out;
}

/** The owning element's metadata ID and the IDs of all metadata descendants, added to `out`. */
export function idsInMeta(meta: NamespaceMeta | undefined, out: string[] = []): string[] {
  const ownId = getOwn(getOwn(meta, 'xml')?.attrs, 'id');
  if (ownId !== undefined) out.push(ownId);
  const element = (el: NamespacedElement): void => {
    for (const name of ['id', 'xml:id']) {
      const id = getOwn(el.attrs, name);
      if (id !== undefined) out.push(id);
    }
    if (el.children) for (const list of Object.values(el.children)) list.forEach(element);
  };
  for (const bucket of Object.values(meta ?? {})) {
    if (bucket.elements) for (const list of Object.values(bucket.elements)) list.forEach(element);
  }
  return out;
}

/** Each `prefix:name="value"` attribute `meta` holds, in `namespaces`' order. */
export function metaAttrList(meta: NamespaceMeta | undefined, namespaces: Record<string, string>): string[] {
  if (!meta) return [];
  const parts: string[] = [];
  for (const prefix of Object.keys(namespaces)) {
    const bucket = getOwn(meta, prefix);
    if (!bucket?.attrs) continue;
    for (const [name, value] of Object.entries(bucket.attrs)) {
      parts.push(`${prefix}:${name}="${escapeAttr(value)}"`);
    }
  }
  return parts;
}

export function metaAttrsXml(meta: NamespaceMeta | undefined, namespaces: Record<string, string>): string {
  const parts = metaAttrList(meta, namespaces);
  return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}

/** Where `ref`, in the bucket of `prefix`, points: its prefix and local name. */
function refTarget(prefix: string, ref: NamespacedRef): [prefix: string, localName: string] {
  const colon = ref.child.indexOf(':');
  return colon < 0 ? [prefix, ref.child] : [ref.child.slice(0, colon), ref.child.slice(colon + 1)];
}

/** Whether a bucket's `content` lists elements of more than one prefix. */
const spansPrefixes = (content: readonly NamespacedRef[]): boolean => content.some((ref) => ref.child.includes(':'));

/** `meta`'s elements as XML, leaving out those in a prefix `namespaces` does not declare: first every list
 *  spanning prefixes, in order, then each declared bucket's other elements, in its own order. */
export function metaElementsXml(meta: NamespaceMeta | undefined, namespaces: Record<string, string>): string {
  if (!meta) return '';
  let out = '';
  const written = new Set<NamespacedElement>();
  const write = (prefix: string, localName: string, el: NamespacedElement | undefined): void => {
    if (!el || written.has(el)) return;
    written.add(el);
    if (isBound(prefix, namespaces)) out += namespacedElementXml(prefix, localName, el, namespaces);
  };
  const resolve = (prefix: string, ref: NamespacedRef): void => {
    const [target, localName] = refTarget(prefix, ref);
    write(target, localName, getOwn(getOwn(meta, target)?.elements ?? {}, localName)?.[ref.index]);
  };
  for (const [prefix, bucket] of Object.entries(meta)) {
    if (bucket.content && spansPrefixes(bucket.content)) for (const ref of bucket.content) resolve(prefix, ref);
  }
  for (const prefix of Object.keys(namespaces)) {
    const bucket = getOwn(meta, prefix);
    if (!bucket?.elements) continue;
    if (bucket.content && !spansPrefixes(bucket.content)) for (const ref of bucket.content) resolve(prefix, ref);
    else if (!bucket.content) {
      for (const [localName, list] of Object.entries(bucket.elements)) for (const el of list) write(prefix, localName, el);
    }
  }
  return out;
}
