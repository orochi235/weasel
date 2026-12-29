/** Reading the elements and attributes in the namespaces a caller names into `NamespaceMeta`. */

import { getOwn, setOwn } from '@weasel-js/registry';

import type { NamespaceMeta, NamespacedContent, NamespacedElement, NamespacedRef } from '../types';
import { SCENE_META_NAMESPACES } from './sceneMeta';
import { NESTING_LIMIT } from '../read/nestingLimit';

/** Each prefix and URI `given` names that leave the scene vocabulary its own, any other told to `onWarn`. `done` is
 *  what is done with metadata under a prefix. */
export function besideSceneNamespaces(
  given: Readonly<Record<string, string>> | undefined, done: 'read' | 'written', onWarn: (m: string) => void,
): [prefix: string, uri: string][] {
  const scene = Object.entries(SCENE_META_NAMESPACES);
  return Object.entries(given ?? {}).filter(([prefix, uri]) => {
    const taken = scene.find(([p, u]) => (p === prefix) !== (u === uri));
    if (!taken) return true;
    if (taken[1] === uri) onWarn(`namespaces: "${prefix}" is not used for ${uri}, whose metadata is under "${taken[0]}"`);
    else onWarn(`namespaces: "${prefix}" is the prefix of ${taken[1]}, so ${uri} is not ${done} under it`);
    return false;
  });
}

/** Each namespace URI a parse collects and the prefix it is filed under: those `given`, and the scene's own, always
 *  under their own prefix, which is where the scene's readers look. */
export function prefixesByUri(given: Readonly<Record<string, string>> | undefined, onWarn: (m: string) => void): Map<string, string> {
  const all = [...Object.entries(SCENE_META_NAMESPACES), ...besideSceneNamespaces(given, 'read', onWarn)];
  return new Map(all.map(([prefix, uri]) => [uri, prefix]));
}

/** `record[key]` as an own entry, made with `make` where it holds none: a name read from the file may be
 *  `constructor` or `__proto__`. */
function ownSlot<V>(record: Record<string, V>, key: string, make: () => NoInfer<V>): V {
  const have = getOwn(record, key);
  if (have !== undefined) return have;
  const made = make();
  setOwn(record, key, made);
  return made;
}

/** Put `el` under `key` in `record`, and say where: a reference {@link NamespacedContent} can hold. */
function pushChild(record: Record<string, NamespacedElement[]>, key: string, el: NamespacedElement): NamespacedRef {
  const list = ownSlot(record, key, () => []);
  list.push(el);
  return { child: key, index: list.length - 1 };
}

function isBlank(text: string, preserveSpace: boolean): boolean {
  return preserveSpace ? text === '' : /^[ \t\r\n]*$/.test(text);
}

/** `pieces`, where grouping them as `text` and children keyed by name would lose their order: text between
 *  elements, or elements of one name with another between them. */
function orderedContent<P extends NamespacedContent>(pieces: readonly P[], preserveSpace = false): P[] | undefined {
  const refs = pieces.flatMap((p) => ('child' in p ? [p.child] : []));
  const mixed = refs.length > 0 && pieces.some((p) => 'text' in p && !isBlank(p.text, preserveSpace));
  const seen = new Set<string>();
  const apart = refs.some((name, i) => {
    const back = i > 0 && refs[i - 1] !== name && seen.has(name);
    seen.add(name);
    return back;
  });
  return mixed || apart ? [...pieces] : undefined;
}

/** Each bucket of `meta` given its `content`, where its elements' order is not theirs grouped by name. */
function withBucketOrder(meta: NamespaceMeta, order: Map<string, NamespacedRef[]>): NamespaceMeta {
  for (const [prefix, pieces] of order) {
    const content = orderedContent(pieces);
    if (content) ownSlot(meta, prefix, () => ({})).content = content;
  }
  return meta;
}

/** Read `el`'s child elements in a declared namespace into `meta`'s buckets, in order: each bucket's own,
 *  or, where they span more than one prefix, all of them on the first one's bucket. */
function collectChildElements(
  el: Element, meta: NamespaceMeta, uriToPrefix: Map<string, string>, onWarn: (m: string) => void,
): void {
  const order = new Map<string, NamespacedRef[]>();
  const all: { prefix: string; at: NamespacedRef }[] = [];
  for (let i = 0; i < el.children.length; i++) {
    const c = el.children[i];
    if (!c.namespaceURI) continue;
    const prefix = uriToPrefix.get(c.namespaceURI);
    if (!prefix) continue;
    const bucket = ownSlot(meta, prefix, () => ({}));
    const at = pushChild((bucket.elements ??= {}), c.localName, collectNamespacedElement(c, uriToPrefix, onWarn));
    const refs = order.get(prefix);
    if (refs) refs.push(at);
    else order.set(prefix, [at]);
    all.push({ prefix, at });
  }
  if (order.size <= 1) {
    withBucketOrder(meta, order);
    return;
  }
  const first = all[0].prefix;
  ownSlot(meta, first, () => ({})).content = all.map(({ prefix, at }) => (
    prefix === first ? at : { child: `${prefix}:${at.child}`, index: at.index }
  ));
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
  collectChildElements(root, meta, uriToPrefix, onWarn);

  return Object.keys(meta).length > 0 ? meta : undefined;
}

const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/';
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const CDATA_NODE = 4;

function inheritedXmlSpace(el: Element): boolean {
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    const space = parent.getAttributeNS(XML_NS, 'space');
    if (space === 'preserve' || space === 'default') return space === 'preserve';
  }
  return false;
}

/** `el` and what it holds, `depth` levels down from the metadata's top, which is 1. */
function collectNamespacedElement(
  el: Element,
  uriToPrefix: Map<string, string>,
  onWarn: (m: string) => void,
  depth = 1,
  inheritedSpace = inheritedXmlSpace(el),
): NamespacedElement {
  const space = el.getAttributeNS(XML_NS, 'space');
  const preserveSpace = space === 'preserve' || (space !== 'default' && inheritedSpace);
  const result: NamespacedElement = { attrs: {} };
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes[i];
    // For namespaced *elements* we collect every attribute (namespaced or
    // not) under the element — unlike root attrs where we filter by NS.
    // A namespace declaration is structural and skipped.
    if (a.namespaceURI === XMLNS_NS) continue;
    // A namespaced attribute keeps its prefix, so `id` and `foo:id` stay apart; one in an undeclared
    // namespace is dropped, as an undeclared child is.
    const prefix = a.namespaceURI == null ? '' : a.namespaceURI === XML_NS ? 'xml' : uriToPrefix.get(a.namespaceURI);
    if (prefix == null) continue;
    setOwn(result.attrs, prefix ? `${prefix}:${a.localName}` : a.localName, a.value);
  }

  if (depth === 1 && space === null && preserveSpace) setOwn(result.attrs, 'xml:space', 'preserve');

  let hasChildElements = false;
  let hadElement = false;
  const pieces: NamespacedContent[] = [];
  for (let node = el.firstChild; node; node = node.nextSibling) {
    if (node.nodeType === TEXT_NODE || node.nodeType === CDATA_NODE) {
      pieces.push({ text: node.nodeValue ?? '' });
      continue;
    }
    if (node.nodeType !== ELEMENT_NODE) continue;
    hadElement = true;
    const c = node as Element;
    const prefix = c.namespaceURI ? uriToPrefix.get(c.namespaceURI) : undefined;
    if (!prefix) continue;  // child in undeclared NS: drop, its text with it
    if (depth >= NESTING_LIMIT) {
      onWarn(`metadata nests more than ${NESTING_LIMIT} deep; what is deeper is dropped`);
      continue;
    }
    hasChildElements = true;
    // A child in another namespace than its parent's keeps its prefix, so it is written back in its own.
    const key = c.namespaceURI === el.namespaceURI ? c.localName : `${prefix}:${c.localName}`;
    pieces.push(pushChild((result.children ??= {}), key, collectNamespacedElement(c, uriToPrefix, onWarn, depth + 1, preserveSpace)));
  }

  if (!hasChildElements) {
    const text = pieces.map((p) => ('text' in p ? p.text : '')).join('');
    // Whitespace alone is the element's text, unless it only laid out children that were dropped.
    if (!isBlank(text, preserveSpace || !hadElement)) result.text = text;
  }
  const content = orderedContent(pieces, preserveSpace);
  if (content) result.content = content;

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
  collectChildElements(el, meta, uriToPrefix, onWarn);
  return Object.keys(meta).length > 0 ? meta : undefined;
}
