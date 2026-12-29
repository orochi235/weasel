/** Writing the attributes and elements a node keeps for declared namespaces. */

import { getOwn, escapeAttr, escapeText } from '@weasel-js/registry';

import { prefixesByUri } from './readMeta';
import { sequenceOf } from './metaOrder';
import type { NamespaceMeta, NamespacedContent, NamespacedElement } from '../types';

/** Whether `prefix` is bound in the document written: one of `namespaces`, or `xml`, which is always bound. */
function isBound(prefix: string, namespaces: Record<string, string>): boolean {
  return prefix === 'xml' || getOwn(namespaces, prefix) != null;
}

type Warn = (message: string) => void;

function attributeParts(entries: Iterable<[string, string]>, namespaces: Record<string, string>, warn: Warn): string[] {
  const chosen = new Map<string, { name: string; value: string }>();
  let preferred: Map<string, string> | undefined;
  for (const [name, value] of entries) {
    const colon = name.indexOf(':');
    const prefix = colon < 0 ? '' : name.slice(0, colon);
    const uri = prefix === 'xml' ? 'http://www.w3.org/XML/1998/namespace' : getOwn(namespaces, prefix);
    if (colon >= 0 && uri === undefined) continue;
    const local = name.slice(colon + 1);
    const key = JSON.stringify([colon < 0 ? undefined : uri, local]);
    const previous = chosen.get(key);
    if (previous) {
      preferred ??= prefixesByUri(namespaces, () => {});
      const keep = uri === 'http://www.w3.org/XML/1998/namespace' ? 'xml' : preferred.get(uri!);
      if (previous.value !== value) warn(`metadata attributes "${previous.name}" and "${name}" share an XML name; keeping one value`);
      if (previous.name === `${keep}:${local}`) continue;
    }
    chosen.set(key, { name, value });
  }
  return Array.from(chosen.values(), ({ name, value }) => `${name}="${escapeAttr(value)}"`);
}

/** `el` as XML, leaving out any attribute or element inside it whose prefix `namespaces` does not
 *  declare, since a parser refuses a document using an unbound prefix. */
function namespacedElementXml(
  prefix: string, localName: string, el: NamespacedElement, namespaces: Record<string, string>, warn: Warn,
): string {
  const attrs = attributeParts(Object.entries(el.attrs), namespaces, warn);
  const head = attrs.length > 0 ? `<${prefix}:${localName} ${attrs.join(' ')}>` : `<${prefix}:${localName}>`;
  const child = (key: string, one: NamespacedElement): string => {
    const colon = key.indexOf(':');
    const [childPrefix, childLocal] = colon < 0 ? [prefix, key] : [key.slice(0, colon), key.slice(colon + 1)];
    return isBound(childPrefix, namespaces) ? namespacedElementXml(childPrefix, childLocal, one, namespaces, warn) : '';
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
export function metaAttrList(meta: NamespaceMeta | undefined, namespaces: Record<string, string>, warn: Warn = () => {}): string[] {
  if (!meta) return [];
  const entries: [string, string][] = [];
  for (const prefix of Object.keys(namespaces)) {
    const bucket = getOwn(meta, prefix);
    if (!bucket?.attrs) continue;
    for (const [name, value] of Object.entries(bucket.attrs)) {
      entries.push([`${prefix}:${name}`, value]);
    }
  }
  return attributeParts(entries, namespaces, warn);
}

export function metaAttrsXml(meta: NamespaceMeta | undefined, namespaces: Record<string, string>, warn: Warn = () => {}): string {
  const parts = metaAttrList(meta, namespaces, warn);
  return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}

/** `meta`'s elements as XML, in their written order. */
export function metaElementsXml(meta: NamespaceMeta | undefined, namespaces: Record<string, string>, warn: Warn = () => {}): string {
  if (!meta) return '';
  let out = '';
  for (const { prefix, name, element } of sequenceOf(meta, Object.keys(namespaces))) {
    if (isBound(prefix, namespaces)) out += namespacedElementXml(prefix, name, element, namespaces, warn);
  }
  return out;
}
