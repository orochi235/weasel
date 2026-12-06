/** Reading the elements and attributes in the namespaces a caller names into `NamespaceMeta`. */

import { getOwn, setOwn } from '@weasel-js/registry';

import type { NamespaceMeta, NamespacedElement } from './types';
import { NESTING_LIMIT } from './nestingLimit';

/** `record[key]` as an own entry, made with `make` where it holds none: a name read from the file may be
 *  `constructor` or `__proto__`. */
function ownSlot<V>(record: Record<string, V>, key: string, make: () => NoInfer<V>): V {
  const have = getOwn(record, key);
  if (have !== undefined) return have;
  const made = make();
  setOwn(record, key, made);
  return made;
}

export function collectDocumentMeta(
  root: Element,
  uriToPrefix: Map<string, string>,
  onWarn: (m: string) => void,
): NamespaceMeta | undefined {
  if (uriToPrefix.size === 0) return undefined;
  const meta: NamespaceMeta = {};

  // Root-level namespaced attributes.
  for (let i = 0; i < root.attributes.length; i++) {
    const a = root.attributes[i];
    if (!a.namespaceURI) continue;
    const prefix = uriToPrefix.get(a.namespaceURI);
    if (!prefix) continue;
    const bucket = ownSlot(meta, prefix, () => ({}));
    setOwn((bucket.attrs ??= {}), a.localName, a.value);
  }

  // Root-level namespaced child elements. The body of these is collected
  // recursively as a generic XML-element tree; geometry inside them is NOT
  // promoted to SvgNodes (that's the consumer's job if they want it).
  for (let i = 0; i < root.children.length; i++) {
    const c = root.children[i];
    if (!c.namespaceURI) continue;
    const prefix = uriToPrefix.get(c.namespaceURI);
    if (!prefix) continue;
    const bucket = ownSlot(meta, prefix, () => ({}));
    const list = ownSlot((bucket.elements ??= {}), c.localName, () => []);
    list.push(collectNamespacedElement(c, uriToPrefix, onWarn));
  }

  return Object.keys(meta).length > 0 ? meta : undefined;
}

const XML_NS = 'http://www.w3.org/XML/1998/namespace';

/** `el` and what it holds, `depth` levels down from the metadata's top, which is 1. */
function collectNamespacedElement(
  el: Element,
  uriToPrefix: Map<string, string>,
  onWarn: (m: string) => void,
  depth = 1,
): NamespacedElement {
  const result: NamespacedElement = { attrs: {} };
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes[i];
    // For namespaced *elements* we collect every attribute (namespaced or
    // not) under the element — unlike root attrs where we filter by NS.
    // Treat `xmlns:*` as structural and skip.
    if (a.name.startsWith('xmlns')) continue;
    // A namespaced attribute keeps its prefix, so `id` and `foo:id` stay apart; one in an undeclared
    // namespace is dropped, as an undeclared child is.
    const prefix = a.namespaceURI == null ? '' : a.namespaceURI === XML_NS ? 'xml' : uriToPrefix.get(a.namespaceURI);
    if (prefix == null) continue;
    setOwn(result.attrs, prefix ? `${prefix}:${a.localName}` : a.localName, a.value);
  }

  let hasChildElements = false;
  for (let i = 0; i < el.children.length; i++) {
    const c = el.children[i];
    if (!c.namespaceURI) continue;
    const prefix = uriToPrefix.get(c.namespaceURI);
    if (!prefix) continue;  // child in undeclared NS: drop
    hasChildElements = true;
    if (depth >= NESTING_LIMIT) {
      onWarn(`metadata nests more than ${NESTING_LIMIT} deep; what is deeper is dropped`);
      break;
    }
    // A child in another namespace than its parent's keeps its prefix, so it is written back in its own.
    const key = c.namespaceURI === el.namespaceURI ? c.localName : `${prefix}:${c.localName}`;
    const list = ownSlot((result.children ??= {}), key, () => []);
    list.push(collectNamespacedElement(c, uriToPrefix, onWarn, depth + 1));
  }

  if (!hasChildElements && el.textContent != null && el.textContent.trim() !== '') {
    result.text = el.textContent;
  }

  return result;
}

/** Per-element namespace meta: walked at every parsed SVG element. */
export function collectElementMeta(
  el: Element,
  uriToPrefix: Map<string, string>,
  onWarn: (m: string) => void,
): NamespaceMeta | undefined {
  if (uriToPrefix.size === 0) return undefined;
  const meta: NamespaceMeta = {};
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes[i];
    if (!a.namespaceURI) continue;
    const prefix = uriToPrefix.get(a.namespaceURI);
    if (!prefix) continue;
    const bucket = ownSlot(meta, prefix, () => ({}));
    setOwn((bucket.attrs ??= {}), a.localName, a.value);
  }
  // Namespaced child elements on a *standard* SVG element (e.g. a <g>) are
  // also surfaced under elements[] in the same shape used at the root.
  for (let i = 0; i < el.children.length; i++) {
    const c = el.children[i];
    if (!c.namespaceURI) continue;
    const prefix = uriToPrefix.get(c.namespaceURI);
    if (!prefix) continue;
    const bucket = ownSlot(meta, prefix, () => ({}));
    const list = ownSlot((bucket.elements ??= {}), c.localName, () => []);
    list.push(collectNamespacedElement(c, uriToPrefix, onWarn));
  }
  return Object.keys(meta).length > 0 ? meta : undefined;
}
