/** An element as {@link xmlParseError} reads it: a DOM `Element` is one. */
export interface XmlParseNode {
  readonly namespaceURI: string | null;
  readonly localName: string;
  readonly textContent: string | null;
  readonly firstElementChild: XmlParseNode | null;
  readonly nextElementSibling: XmlParseNode | null;
}

/** Gecko's and jsdom's report, which takes the place of the document element. */
const MOZILLA = 'http://www.mozilla.org/newlayout/xml/parsererror.xml';
const XHTML = 'http://www.w3.org/1999/xhtml';

const is = (el: XmlParseNode | null, ns: string, name: string): boolean => el !== null && el.namespaceURI === ns && el.localName === name;

/** Blink's and WebKit's report: an XHTML `<parsererror>` opening with the `<h3>` heading they write. */
const reportOf = (el: XmlParseNode | null): XmlParseNode | undefined =>
  el !== null && is(el, XHTML, 'parsererror') && is(el.firstElementChild, XHTML, 'h3') ? el : undefined;

/**
 * The `<parsererror>` a `DOMParser` put in `doc` to say it could not read it, or `undefined` for a document it read. It is
 * judged by where a parser puts it, not searched for: Gecko's and jsdom's in their own namespace as the document element,
 * Blink's and WebKit's in XHTML's, opening with an `<h3>`, as the document element, its first child, or the first child of
 * the `<body>` an engine wraps a broken document in. A document's own `parsererror` element anywhere else is not one.
 */
export function xmlParseError(doc: { readonly documentElement: XmlParseNode | null }): XmlParseNode | undefined {
  const root = doc.documentElement;
  if (root === null) return undefined;
  if (is(root, MOZILLA, 'parsererror')) return root;
  const report = reportOf(root) ?? reportOf(root.firstElementChild);
  if (report !== undefined || !is(root, XHTML, 'html')) return report;
  for (let el = root.firstElementChild; el !== null; el = el.nextElementSibling) {
    if (is(el, XHTML, 'body')) return reportOf(el.firstElementChild);
  }
  return undefined;
}
