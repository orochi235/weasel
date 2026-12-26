/**
 * A glyph body read as a tree of elements, and written back. Only as much XML as glyph bodies use: elements,
 * attributes in either quote, text, and comments, which are dropped.
 */

/** An element: its name, its attributes in source order, and what it holds. */
export interface MarkupElement {
  name: string;
  attrs: readonly (readonly [string, string])[];
  children: MarkupNode[];
}

/** An element, or text kept as written. */
export type MarkupNode = MarkupElement | string;

/** A comment, or a tag, stepping over quoted values so a `>` inside one does not end it. */
const TOKEN = /<!--[\s\S]*?-->|<(\/?)([A-Za-z_][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
/** An attribute: its name, then its value in double or single quotes. */
const ATTR = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** `body`'s top-level nodes. A close tag with no open one is ignored; an element left open ends with the body. */
export function parseMarkup(body: string): MarkupNode[] {
  const root: MarkupElement = { name: '', attrs: [], children: [] };
  const stack: MarkupElement[] = [root];
  let at = 0;
  for (const m of body.matchAll(TOKEN)) {
    const top = stack.at(-1)!;
    if (m.index > at) top.children.push(body.slice(at, m.index));
    at = m.index + m[0].length;
    const name = m[2];
    if (name === undefined) continue;
    if (m[1]) {
      let open = stack.length - 1;
      while (open > 0 && stack[open]!.name !== name) open--;
      if (open > 0) stack.length = open;
      continue;
    }
    const rest = m[3]!;
    const el: MarkupElement = {
      name,
      attrs: [...rest.matchAll(ATTR)].map((a) => [a[1]!, a[2] ?? a[3] ?? ''] as const),
      children: [],
    };
    top.children.push(el);
    if (!/\/\s*$/.test(rest)) stack.push(el);
  }
  if (at < body.length) stack.at(-1)!.children.push(body.slice(at));
  return root.children;
}

/** A `style` attribute's declarations, by lowercased property, `!important` dropped. A later one wins. */
export function parseStyle(style: string | undefined): Map<string, string> {
  const out = new Map<string, string>();
  if (!style) return out;
  for (const decl of style.split(';')) {
    const colon = decl.indexOf(':');
    if (colon < 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const value = decl.slice(colon + 1).replace(/!\s*important\s*$/i, '').trim();
    if (prop && value) out.set(prop, value);
  }
  return out;
}

/** What an element declares: its attributes, then its `style` declarations, which win. */
export function declared(el: MarkupElement): Map<string, string> {
  const out = new Map<string, string>();
  let style: string | undefined;
  for (const [name, value] of el.attrs) {
    if (name === 'style') style = value;
    else out.set(name, value.trim());
  }
  for (const [prop, value] of parseStyle(style)) out.set(prop, value);
  return out;
}

const quote = (v: string) => v.replace(/"/g, '&quot;');

/** An element written out with `attrs` in place of its own and `inner` as what it holds. */
export function writeElement(name: string, attrs: readonly (readonly [string, string])[], inner: string): string {
  const a = attrs.map(([k, v]) => ` ${k}="${quote(v)}"`).join('');
  return inner === '' ? `<${name}${a}/>` : `<${name}${a}>${inner}</${name}>`;
}
