/**
 * What a mounted tree can leave on the document after it unmounts, as a value to compare before and after: the
 * tree under `<head>` and `<body>` itself, one line per element giving its place, its tag, its attributes and its own
 * text, and the attributes on `<html>` and `<body>`. So an overlay left in a portal host, text left in a live region,
 * a scroll lock's class left on a wrapper, or a modal's `aria-hidden` left on the wrong sibling all show, and a failing
 * `toEqual` names the line that differs.
 */
export function domResidue(): string[] {
  const out = [`<html> ${attrs(document.documentElement)}`];
  walk(document.head, 'head', out);
  walk(document.body, 'body', out);
  return out;
}

const attrs = (el: Element): string => [...el.attributes].map((a) => `${a.name}=${JSON.stringify(a.value)}`).sort().join(' ');

/** `el` and every element under it, each as `path <tag attrs> "own text"`, where `path` counts element children. */
function walk(el: Element, path: string, out: string[]): void {
  const text = [...el.childNodes]
    .filter((n) => n.nodeType === 3)
    .map((n) => JSON.stringify(n.nodeValue))
    .join(' ');
  out.push(`${path} <${el.tagName.toLowerCase()}${el.attributes.length ? ` ${attrs(el)}` : ''}>${text ? ` ${text}` : ''}`);
  let i = 0;
  for (const child of el.children) walk(child, `${path}/${i++}`, out);
}
