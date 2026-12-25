/** Where a `DOMParser` puts the `<parsererror>` it reports with: Gecko and jsdom in their own namespace, Blink and WebKit
 *  in XHTML's. One in any other namespace, or in none, is the document's own element of that name. */
const PARSE_ERROR_NAMESPACES = ['http://www.mozilla.org/newlayout/xml/parsererror.xml', 'http://www.w3.org/1999/xhtml'];

/** The `<parsererror>` a `DOMParser` put in `doc` to say it could not read it, or `undefined` for a document it read. A
 *  well-formed document's own `parsererror` element is not taken for one. */
export function xmlParseError<E>(doc: { getElementsByTagNameNS(ns: string, name: string): ArrayLike<E> }): E | undefined {
  for (const ns of PARSE_ERROR_NAMESPACES) {
    const found = doc.getElementsByTagNameNS(ns, 'parsererror')[0];
    if (found !== undefined) return found;
  }
  return undefined;
}
