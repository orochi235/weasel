/** One graph page as a Mermaid ER diagram: boxes as entities, their rows past the name as attributes, edges as relationships. */
import type { MarkerRef } from '@weasel-js/core';
import type { DataNode, LayoutDirection } from '@weasel-js/diagram';
import { getOwn } from '@weasel-js/registry';
import type { DiagramDocument, ExportResult, WriteOptions } from '../../document';
import { edgeStyleIn, graphOut, type GraphOut } from '../../graphWrite';
import { readsAsStatement, titleLines } from '../common/lines';
import { dashed, markerKey, styleProps, warnDash } from '../common/styles';
import { mermaidEscaped, mermaidIds, oneLine, unquote } from '../common/text';
import { labelRows } from '../../rowLines';
import { ER_COVERAGE } from './coverage';
import { ATTRIBUTE, ER_BARE_NAME, ER_QUOTED_NAME } from './parse';

const HEADER: Readonly<Record<LayoutDirection, string>> = { down: 'TB', up: 'BT', right: 'LR', left: 'RL' };

/** Each crow's-foot marker as the left and the right end of a relationship. */
const ENDS: Readonly<Record<string, readonly [string, string]>> = {
  'crow-zero-one': ['|o', 'o|'], 'crow-one': ['||', '||'], 'crow-zero-many': ['}o', 'o{'], 'crow-one-many': ['}|', '|{'],
};

/** An entity's name and attribute lines. A row past the name with no field is written as it reads, and dropped, with a
 *  warning, when it would not read as an attribute. */
function entityParts(out: GraphOut, node: DataNode): { name: string; attributes: string[] } {
  const text = labelRows(node).filter((r) => r.kind === 'label' || r.kind === 'field');
  // Only a label row names the entity; with none first, its id does, and every row is an attribute.
  const [first] = text;
  const name = first?.kind === 'label' ? first.text : node.id;
  const rest = first?.kind === 'label' ? text.slice(1) : text;
  const lines = rest.map((r) => oneLine(r.kind === 'field' ? `${r.label} ${r.value}` : (r as { text: string }).text, 'ER', (m) => out.warnings.add(m)).trim());
  const attributes = lines.filter((l) => ATTRIBUTE.test(l) && readsAsStatement(l));
  if (attributes.length < lines.length) {
    out.warnings.add('Mermaid ER attributes are a type, a name, keys, and a quoted comment; rows that are not were dropped.');
  }
  return { name, attributes };
}

/** A bare name Mermaid's ER lexer reads as a keyword before it reads a name, its rules being tried in order: a `u`
 *  (a parent end), `to`, `one`, `many`, `1`, `--`, or a statement word, in any case. Such a name is written quoted. */
const KEYWORD_LEAD = /^(?:u|to|one|many|class|style|erdiagram|acctitle|accdescr|1|--)/i;

/** Each node's id as an ER diagram spells it: bare where Mermaid reads it bare, else in quotes, else, with a warning,
 *  cleaned to a name no other id takes. */
function erNames(out: GraphOut, ids: readonly string[]): Map<string, string> {
  const held = ids.filter((id) => ER_QUOTED_NAME.test(id));
  const cleaned = mermaidIds(ids.filter((id) => !ER_QUOTED_NAME.test(id)), {
    unicode: true, keywords: [], reserved: held, id: ER_QUOTED_NAME,
    renamed: () => out.warnings.add('Mermaid ER entity names hold no quote, %, backslash, or line break; ids with one were written cleaned.'),
  });
  const spelled = (name: string) =>
    ER_BARE_NAME.test(name) && !KEYWORD_LEAD.test(name) ? name : `"${name}"`;
  return new Map(ids.map((id) => [id, spelled(cleaned.get(id) ?? id)]));
}

function end(out: GraphOut, marker: MarkerRef | null | undefined, side: 0 | 1): string {
  const key = markerKey(marker, (m) => out.warnings.add(m));
  if (key === 'crow-many') {
    out.warnings.add('Mermaid ER relationships have no many end without a minimum; it was written as zero or more.');
    return ENDS['crow-zero-many']![side];
  }
  const known = key === undefined ? undefined : getOwn(ENDS, key);
  if (known === undefined) out.warnings.add('Mermaid ER relationships end in crow\'s feet; other ends were written as exactly one.');
  return (known ?? ENDS['crow-one']!)[side];
}

/** Writes the page `opts.page` names, else the first, as a Mermaid ER diagram. */
export function writeErDiagram(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const out = graphOut(doc, opts, 'Mermaid', ER_COVERAGE, { boxes: false });
  if (out === null) return { text: 'erDiagram\n', warnings: [] };
  const { page } = out;
  if (out.clusters.length > 0) out.warnings.add('Mermaid ER diagrams have no containers; they were dropped.');
  const ids = erNames(out, page.data.nodes.map((n) => n.id));
  // `style` and `class` take no quoted name, so a quoted entity's colors go by a class of its own.
  const styled = new Map<string, string>();
  const lines = [...titleLines(page.name), 'erDiagram'];
  if (page.direction !== undefined && page.direction !== 'down') lines.push(`  direction ${HEADER[page.direction]}`);
  for (const n of page.data.nodes) {
    const { name, attributes } = entityParts(out, n);
    const id = ids.get(n.id)!;
    const props = styleProps(out.own.node(n) ?? {});
    const cls = props !== '' && id.startsWith('"') ? `es${styled.size + 1}` : undefined;
    if (cls !== undefined) styled.set(cls, props);
    const head = `${id}${name === unquote(id) ? '' : `["${mermaidEscaped([name])}"]`}${cls !== undefined ? `:::${cls}` : ''}`;
    if (attributes.length === 0) lines.push(`  ${head}`);
    else lines.push(`  ${head} {`, ...attributes.map((a) => `    ${a}`), '  }');
  }
  for (const e of out.edges) {
    if (!ids.has(e.from) || !ids.has(e.to)) {
      out.warnings.add('Mermaid ER relationships join entities; connectors to containers were dropped.');
      continue;
    }
    const style = edgeStyleIn(out, e);
    const body = dashed(style.dash) ? '..' : '--';
    warnDash(style.dash, 'ER diagram', (m) => out.warnings.add(m));
    lines.push(`  ${ids.get(e.from)} ${end(out, style.markerStart, 0)}${body}${end(out, style.markerEnd, 1)} ${ids.get(e.to)} : "${mermaidEscaped([e.label ?? ''])}"`);
  }
  for (const [cls, props] of styled) lines.push(`  classDef ${cls} ${props}`);
  for (const n of page.data.nodes) {
    const id = ids.get(n.id)!;
    const props = styleProps(out.own.node(n) ?? {});
    if (props !== '' && !id.startsWith('"')) lines.push(`  style ${id} ${props}`);
  }
  return { text: `${lines.join('\n')}\n`, warnings: out.warnings.all() };
}
