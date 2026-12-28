import { escapeAttr } from '@weasel-js/registry';

import { XML_TOKEN } from './xmlTokens';

const ELEMENT = /^<(\/?)([^\s/!?<>]+)([\s\S]*)>$/;
const ATTRIBUTE = /\s+([^\s=]+)\s*=\s*(?:"[^"]*"|'[^']*')/g;

function firstElement(xml: string): RegExpExecArray | null {
  const first = xml.matchAll(XML_TOKEN).next().value;
  return first?.index === 0 ? ELEMENT.exec(first[0]) : null;
}

/**
 * `xml` with `attrs` added to its first element and `children` written inside
 * it, before its closing tag. An attribute the element already has is
 * replaced, as an element cannot hold one name twice. That element is the one
 * a node's `id` goes on.
 */
export function withDecoration(
  xml: string, attrs: Readonly<Record<string, string>> | undefined, children: string | undefined,
): string {
  const added = Object.entries(attrs ?? {}).map(([k, v]) => ` ${k}="${escapeAttr(v)}"`).join('');
  if (added === '' && !children) return xml;
  const first = firstElement(xml);
  if (!first || first[1]) return xml;
  const [open, , name, given] = first;
  const selfClosing = given.endsWith('/');
  const names = new Set(Object.keys(attrs ?? {}));
  const inner = (selfClosing ? given.slice(0, -1) : given).replace(ATTRIBUTE, (whole, n: string) => (names.has(n) ? '' : whole));
  const head = `<${name}${inner}${added}`;
  if (selfClosing) return children ? `${head}>${children}</${name}>${xml.slice(open.length)}` : `${head}/>${xml.slice(open.length)}`;
  const close = closeOf(xml, name, open.length);
  if (close < 0) return `${head}>${xml.slice(open.length)}`;
  return `${head}>${xml.slice(open.length, close)}${children ?? ''}${xml.slice(close)}`;
}

/** Where the closing tag of the element opened just before `from` begins, or -1. */
function closeOf(xml: string, name: string, from: number): number {
  let depth = 1;
  for (const token of xml.slice(from).matchAll(XML_TOKEN)) {
    const element = ELEMENT.exec(token[0]);
    if (!element || element[2] !== name || element[3].endsWith('/')) continue;
    depth += element[1] ? -1 : 1;
    if (depth === 0) return from + token.index;
  }
  return -1;
}

/** Whether `xml` is more than one element side by side, as an outlined stroke is. */
export function writesSiblings(xml: string): boolean {
  const first = firstElement(xml);
  if (!first || first[1]) return false;
  if (first[3].endsWith('/')) return xml.length > first[0].length;
  const close = closeOf(xml, first[2], first[0].length);
  return close >= 0 && xml.indexOf('>', close) + 1 < xml.length;
}
