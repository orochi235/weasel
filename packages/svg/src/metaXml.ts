/** Writing the attributes and elements a node keeps for declared namespaces. */

import { getOwn, escapeAttr, escapeText } from '@weasel-js/registry';

import type { NamespaceMeta, NamespacedElement } from './types';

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
  let body = '';
  if (el.children) {
    for (const [childName, list] of Object.entries(el.children)) {
      const colon = childName.indexOf(':');
      const [childPrefix, childLocal] = colon < 0 ? [prefix, childName] : [childName.slice(0, colon), childName.slice(colon + 1)];
      if (!isBound(childPrefix, namespaces)) continue;
      for (const child of list) body += namespacedElementXml(childPrefix, childLocal, child, namespaces);
    }
  } else if (el.text != null) {
    body = escapeText(el.text);
  }
  return `${head}${body}</${prefix}:${localName}>`;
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

export function metaElementsXml(meta: NamespaceMeta | undefined, namespaces: Record<string, string>): string {
  if (!meta) return '';
  let out = '';
  for (const prefix of Object.keys(namespaces)) {
    const bucket = getOwn(meta, prefix);
    if (!bucket?.elements) continue;
    for (const [localName, list] of Object.entries(bucket.elements)) {
      for (const el of list) out += namespacedElementXml(prefix, localName, el, namespaces);
    }
  }
  return out;
}
