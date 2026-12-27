/**
 * What a mounted tree can leave on the document after it unmounts, as a value to compare before and after: the
 * tree under `<head>` and `<body>` itself, open shadow roots included, one line per element giving its place, its tag
 * and its attributes, one per text node giving its place and its text, and the attributes on `<html>`. So an overlay
 * left in a portal host, text left in a live region or moved past a sibling, a scroll lock's class left on a wrapper,
 * or a modal's `aria-hidden` left on the wrong sibling all show, and a failing `toEqual` names the line that differs.
 * A shadow root's `adoptedStyleSheets` are not listed: `adoptCssOnce` leaves its sheet there on purpose.
 */
export function domResidue(): string[] {
  const out = [`<html> ${attrs(document.documentElement)}`];
  walk(document.head, 'head', out);
  walk(document.body, 'body', out);
  return out;
}

const attrs = (el: Element): string => [...el.attributes].map((a) => `${a.name}=${JSON.stringify(a.value)}`).sort().join(' ');

/** `el` and everything under it, a line each: `path <tag attrs>` or `path "text"`, where `path` counts the elements and
 *  text nodes among siblings and `#shadow` steps into an open shadow root. */
function walk(el: Element, path: string, out: string[]): void {
  out.push(`${path} <${el.tagName.toLowerCase()}${el.attributes.length ? ` ${attrs(el)}` : ''}>`);
  if (el.shadowRoot) walkChildren(el.shadowRoot, `${path}/#shadow`, out);
  walkChildren(el, path, out);
}

function walkChildren(parent: Element | ShadowRoot, path: string, out: string[]): void {
  let i = 0;
  for (const child of parent.childNodes) {
    if (child.nodeType === 1) walk(child as Element, `${path}/${i++}`, out);
    else if (child.nodeType === 3) out.push(`${path}/${i++} ${JSON.stringify(child.nodeValue)}`);
  }
}
