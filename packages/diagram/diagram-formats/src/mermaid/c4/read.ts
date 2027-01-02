/**
 * A Mermaid C4 diagram as a one-page document: elements as boxes of their
 * kind's outline and role, boundaries and deployment nodes as containers, and
 * relationships as edges labeled with their technology.
 */
import type { MarkerRef } from '@weasel-js/paint';
import type { DataPlainContainer, DataEdge, DataNode, EdgeStyle, NodeStyle } from '@weasel-js/diagram';
import { getOwn, Warnings } from '@weasel-js/registry';
import type { ImportResult } from '../../document';
import { decodeEntities, graphPage } from '../../graphRead';
import { lineError } from '../../lineError';
import { readPageName } from '../common/lines';
import { mermaidColor } from '../common/styles';
import { ELEMENT_WIDTH, elementRows, hasTechnology, kindOfMacro, outlineOf, roleOf } from './kinds';
import { parseC4, type C4Args, type C4Header, type C4Stmt } from './parse';

/** Each boundary macro, as the type its container's label names after its title. */
export const BOUNDARY_TYPES: Readonly<Record<string, string | null>> = {
  Enterprise_Boundary: 'enterprise', System_Boundary: 'system', Container_Boundary: 'container', Boundary: null,
  Deployment_Node: null, Node: null, Node_L: null, Node_R: null,
};

/** Each relationship macro's ports, from end then to end, by the way it says the target lies. */
type RelWay = 'U' | 'Up' | 'D' | 'Down' | 'L' | 'Left' | 'R' | 'Right' | 'Back';
const REL_PORTS: Readonly<Partial<Record<RelWay, readonly [string, string]>>> = {
  U: ['n', 's'], Up: ['n', 's'], D: ['s', 'n'], Down: ['s', 'n'], L: ['w', 'e'], Left: ['w', 'e'], R: ['e', 'w'], Right: ['e', 'w'],
};
/** The relationship macros Mermaid has: `Rel` and its ways, `BiRel`, and `RelIndex`. */
const REL = /^(?:(Rel)(?:_(U|Up|D|Down|L|Left|R|Right|Back))?|(BiRel|RelIndex))$/;

/** The notation each header reads into. */
export const C4_NOTATIONS: Readonly<Record<C4Header, string>> = {
  C4Context: 'c4-context', C4Container: 'c4-container', C4Component: 'c4-component', C4Dynamic: 'c4-dynamic', C4Deployment: 'c4-deployment',
};

/** Each macro family's parameters in Mermaid's order (its C4 docs), which a call gives in place or as `$name=value`. */
const ELEMENT_PARAMS = ['alias', 'label', 'descr'];
const TECH_ELEMENT_PARAMS = ['alias', 'label', 'techn', 'descr'];
const TYPED_BOUNDARY_PARAMS = ['alias', 'label', 'type'];
const BOUNDARY_PARAMS = ['alias', 'label'];
const REL_PARAMS = ['from', 'to', 'label', 'techn'];
const ELEMENT_STYLE_PARAMS = ['elementName', 'bgColor', 'fontColor', 'borderColor'];
const REL_STYLE_PARAMS = ['from', 'to', 'textColor', 'lineColor'];

/** A call's arguments resolved against its macro's parameters: each parameter's value by name, and what no parameter
 *  takes, as how many arguments in place past the last and the names given that are none of them. */
interface Resolved {
  fields: ReadonlyMap<string, string>;
  extra: number;
  unknown: readonly string[];
}

/** `args` resolved against `params`, as Mermaid reads a call: an argument in place `i` sets parameter `i`, and a
 *  `$name=value` one, which takes up its place, sets the parameter it names, over a value in that parameter's place. */
function resolve(args: C4Args, params: readonly string[]): Resolved {
  const fields = new Map<string, string>();
  let extra = 0;
  args.forEach((a, i) => {
    if (a.name !== undefined) return;
    if (i >= params.length) extra += a.value !== undefined ? 1 : 0;
    else if (a.value !== undefined) fields.set(params[i]!, a.value);
  });
  const unknown: string[] = [];
  for (const a of args) {
    if (a.name === undefined) continue;
    if (!params.includes(a.name)) unknown.push(a.name);
    else if (a.value !== undefined) fields.set(a.name, a.value);
  }
  return { fields, extra, unknown };
}

/** A name as written, a quoted empty one kept empty; `alias` where none was given, or only a bare blank. */
const nameText = (s: string | undefined, alias: string): string => (s === undefined ? alias : decodeEntities(s, true));

const text = (s: string | undefined): string | undefined => (s === undefined || s === '' ? undefined : decodeEntities(s, true));

class C4Reader {
  readonly warnings = new Warnings();
  readonly nodes = new Map<string, DataNode>();
  readonly containers: DataPlainContainer[] = [];
  readonly edges: DataEdge[] = [];
  title: string | undefined;

  /** Warns of what a macro's call gives that no parameter a diagram holds takes. */
  extras(r: Resolved): void {
    if (r.extra > 0) this.warnings.add('Mermaid C4 sprites, tags, links, and descriptions a diagram does not hold were dropped.');
    for (const key of r.unknown) this.warnings.list('Mermaid C4 arguments a diagram does not hold were dropped', `$${key}`);
  }

  claim(alias: string, line: number): void {
    if (this.nodes.has(alias) || this.containers.some((c) => c.id === alias)) {
      throw lineError('Mermaid', line, `"${alias}" already names an element or boundary`);
    }
  }

  walk(stmts: readonly C4Stmt[], members: string[]): void {
    for (const s of stmts) {
      if (s.kind === 'title') {
        this.title = s.text;
        continue;
      }
      const kind = kindOfMacro(s.macro);
      if (kind !== null) {
        const r = resolve(s.args, hasTechnology(kind) ? TECH_ELEMENT_PARAMS : ELEMENT_PARAMS);
        const alias = r.fields.get('alias');
        if (alias === undefined) throw lineError('Mermaid', s.line, `${s.macro} needs an alias`);
        this.claim(alias, s.line);
        this.extras(r);
        this.nodes.set(alias, {
          id: alias, rows: elementRows(kind, nameText(r.fields.get('label'), alias), text(r.fields.get('techn')), text(r.fields.get('descr'))),
          outline: outlineOf(kind), style: roleOf(kind), width: ELEMENT_WIDTH,
        });
        members.push(alias);
      } else if (Object.hasOwn(BOUNDARY_TYPES, s.macro)) this.boundary(s, members);
      else if (REL.test(s.macro)) this.rel(s);
      else if (s.macro === 'UpdateElementStyle') this.elementStyle(s);
      else if (s.macro === 'UpdateRelStyle') this.relStyle(s);
      else this.warnings.list('Mermaid C4 statements a diagram does not hold were dropped', s.macro);
      if (s.body !== undefined && !Object.hasOwn(BOUNDARY_TYPES, s.macro)) throw lineError('Mermaid', s.line, `${s.macro} opens no boundary`);
    }
  }

  boundary(s: Extract<C4Stmt, { kind: 'call' }>, members: string[]): void {
    const fixed = getOwn(BOUNDARY_TYPES, s.macro);
    const r = resolve(s.args, fixed !== null ? BOUNDARY_PARAMS : TYPED_BOUNDARY_PARAMS);
    const alias = r.fields.get('alias');
    if (alias === undefined) throw lineError('Mermaid', s.line, `${s.macro} needs an alias`);
    this.claim(alias, s.line);
    if (s.macro === 'Node_L' || s.macro === 'Node_R') this.warnings.add('Mermaid C4 deployment node sides were dropped.');
    this.extras(r);
    const kindText = fixed ?? text(r.fields.get('type'));
    const label = `${nameText(r.fields.get('label'), alias)}${kindText !== undefined ? ` [${kindText}]` : ''}`;
    const inner: string[] = [];
    this.containers.push({ id: alias, role: 'container', label });
    members.push(alias);
    this.walk(s.body ?? [], inner);
    const at = this.containers.findIndex((c) => c.id === alias);
    if (inner.length > 0) this.containers[at] = { ...this.containers[at]!, members: inner };
  }

  rel(s: Extract<C4Stmt, { kind: 'call' }>): void {
    const [, rel, way, other] = REL.exec(s.macro)! as unknown as [string, string | undefined, RelWay | undefined, string | undefined];
    const macro = rel ?? other!;
    if (macro === 'RelIndex') this.warnings.add('Mermaid C4 relationship indexes were dropped.');
    const r = resolve(macro === 'RelIndex' ? s.args.slice(1) : s.args, REL_PARAMS);
    const [from, to, label, tech] = REL_PARAMS.map((p) => r.fields.get(p));
    if (from === undefined || to === undefined) throw lineError('Mermaid', s.line, `${s.macro} needs two ends`);
    this.extras(r);
    const ports = way !== undefined ? REL_PORTS[way] : undefined;
    const back = way === 'Back';
    const colors: Partial<EdgeStyle> = {
      ...(macro === 'BiRel' || back ? { markerStart: 'arrow' as MarkerRef } : {}),
      ...(back ? { markerEnd: null } : {}),
    };
    const words = [text(label), text(tech) !== undefined ? `[${text(tech)}]` : undefined].filter((w) => w !== undefined);
    this.edges.push({
      from, to,
      ...(ports !== undefined ? { fromPort: ports[0], toPort: ports[1] } : {}),
      ...(words.length > 0 ? { label: words.join(' ') } : {}),
      ...(Object.keys(colors).length > 0 ? { colors } : {}),
    });
  }

  elementStyle(s: Extract<C4Stmt, { kind: 'call' }>): void {
    const r = resolve(s.args, ELEMENT_STYLE_PARAMS);
    const [alias, bgColor, fontColor, borderColor] = ELEMENT_STYLE_PARAMS.map((p) => r.fields.get(p));
    this.extras(r);
    const [fill, stroke, text] = [bgColor, borderColor, fontColor].map((c) => mermaidColor(c, this.warnings));
    const colors: Partial<NodeStyle> = {
      ...(fill !== undefined ? { fill } : {}), ...(stroke !== undefined ? { stroke } : {}), ...(text !== undefined ? { text } : {}),
    };
    const node = this.nodes.get(alias ?? '');
    const box = this.containers.findIndex((c) => c.id === alias);
    if (node !== undefined) this.nodes.set(node.id, { ...node, colors: { ...node.colors, ...colors } });
    else if (box >= 0) this.containers[box] = { ...this.containers[box]!, colors: { ...this.containers[box]!.colors, ...colors } };
    else this.warnings.list('Mermaid C4 styles naming no element or boundary declared above them were dropped', alias ?? '');
  }

  relStyle(s: Extract<C4Stmt, { kind: 'call' }>): void {
    const r = resolve(s.args, REL_STYLE_PARAMS);
    const [from, to, textColor, lineColor] = REL_STYLE_PARAMS.map((p) => r.fields.get(p));
    this.extras(r);
    const [stroke, label] = [lineColor, textColor].map((c) => mermaidColor(c, this.warnings));
    const colors: Partial<EdgeStyle> = { ...(stroke !== undefined ? { stroke } : {}), ...(label !== undefined ? { label } : {}) };
    const at = this.edges.findIndex((e) => e.from === from && e.to === to);
    if (at < 0) this.warnings.list('Mermaid C4 styles naming no relationship declared above them were dropped', `${from ?? ''} -> ${to ?? ''}`);
    else this.edges[at] = { ...this.edges[at]!, colors: { ...this.edges[at]!.colors, ...colors } };
  }
}

/** Reads a Mermaid C4 diagram into a one-page document whose `notation` names its header (`'c4-context'`, …). Throws,
 *  naming the line, on text that is not one. */
export function readC4(source: string): ImportResult {
  const { source: src, header, stmts } = parseC4(source);
  const r = new C4Reader();
  r.walk(stmts, []);
  const known = (id: string) => r.nodes.has(id) || r.containers.some((c) => c.id === id);
  const edges = r.edges.filter((e) => known(e.from) && known(e.to));
  if (edges.length < r.edges.length) r.warnings.add('Mermaid C4 relationships to elements never declared were dropped.');
  const name = readPageName(src, r.warnings, r.title);
  const page = graphPage({ ...(name !== undefined ? { name } : {}), nodes: [...r.nodes.values()], edges, containers: r.containers });
  return { document: { pages: [{ ...page, notation: C4_NOTATIONS[header] }] }, warnings: r.warnings.all() };
}
