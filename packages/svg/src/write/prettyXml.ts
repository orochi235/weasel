import { SVG_NS, WEASEL_NS } from '../read/svgTag';
import { XML_TOKEN, isTag, isClose, isSelfClosing } from './xmlTokens';

const SVG_CONTAINERS = new Set([
  'svg', 'g', 'defs', 'symbol', 'switch', 'clipPath', 'mask', 'marker', 'pattern',
  'linearGradient', 'radialGradient', 'filter',
]);
const WEASEL_CONTAINERS = new Set(['conicGradient', 'meshGradient']);
const ROOT_NAMESPACES = new Map([['', SVG_NS]]);
const ATTRIBUTE = /\s+([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function indentableNamespaces(tag: string, inherited: ReadonlyMap<string, string>): ReadonlyMap<string, string> | undefined {
  const name = /^<([^\s/>]+)/.exec(tag)![1];
  const colon = name.indexOf(':');
  const prefix = colon < 0 ? '' : name.slice(0, colon);
  const local = name.slice(colon + 1);
  let declared: Map<string, string> | undefined;
  for (const [, attr, doubleQuoted, singleQuoted] of tag.matchAll(ATTRIBUTE)) {
    const value = doubleQuoted ?? singleQuoted;
    if (attr === 'xml:space' && value === 'preserve') return undefined;
    if (attr === 'xmlns' || attr.startsWith('xmlns:')) {
      (declared ??= new Map(inherited)).set(attr.slice(6), value);
    }
  }
  const namespaces = declared ?? inherited;
  const uri = namespaces.get(prefix);
  if (uri === SVG_NS && SVG_CONTAINERS.has(local)) return namespaces;
  if (uri === WEASEL_NS && WEASEL_CONTAINERS.has(local)) return namespaces;
  return undefined;
}

/** Index of the close tag matching the open tag at `open`. */
function matchingClose(tokens: readonly string[], open: number): number {
  let depth = 0;
  for (let i = open; i < tokens.length; i++) {
    const t = tokens[i];
    if (!isTag(t) || isSelfClosing(t)) continue;
    depth += isClose(t) ? -1 : 1;
    if (depth === 0) return i;
  }
  return tokens.length - 1;
}

/**
 * Indent inside SVG structural containers and Weasel paint definitions.
 * Other elements and subtrees with preserved whitespace stay whole, as does
 * any element with direct character data.
 */
export function prettyXml(xml: string): string {
  const tokens = xml.match(XML_TOKEN) ?? [];
  const open: number[] = [];
  const characterData = new Set<number>();
  for (const [i, token] of tokens.entries()) {
    if (!isTag(token)) {
      const parent = open.at(-1);
      if (parent !== undefined) characterData.add(parent);
    } else if (isClose(token)) {
      open.pop();
    } else if (!isSelfClosing(token)) {
      open.push(i);
    }
  }
  const lines: string[] = [];
  const scopes: ReadonlyMap<string, string>[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const depth = scopes.length;
    if (!isTag(t) || isSelfClosing(t)) {
      lines.push('  '.repeat(depth) + t);
    } else if (isClose(t)) {
      scopes.pop();
      lines.push('  '.repeat(scopes.length) + t);
    } else {
      const namespaces = !characterData.has(i) && !isClose(tokens[i + 1] ?? '')
        ? indentableNamespaces(t, scopes.at(-1) ?? ROOT_NAMESPACES) : undefined;
      if (namespaces) {
        lines.push('  '.repeat(depth) + t);
        scopes.push(namespaces);
      } else {
        const close = matchingClose(tokens, i);
        lines.push('  '.repeat(depth) + tokens.slice(i, close + 1).join(''));
        i = close;
      }
    }
  }
  return lines.join('\n');
}
