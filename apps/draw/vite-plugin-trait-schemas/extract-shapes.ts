/**
 * Produces a `ShapeSchema` per kind the `insert` dep builds a node for with no
 * consumer factory (`KIT_INSERT_KINDS` in `@weasel-js/editing`'s
 * `deps/insert.ts`). A kind's data is read through the checker from its entry
 * in that file's `KitInsertData`, the declared type every branch building the
 * kind `satisfies`; its pose is the dep's `pose`, the insert's resolved extent.
 * No row carries a default: what an insert writes is computed from its input.
 */
import { type Node, type Project, SyntaxKind, type Type } from 'ts-morph';
import { resolve } from 'node:path';
import type { PropertyDescriptor, ShapeSchema } from '../src/dev/traitSchemas.types.ts';
import { srcRef, sourceFileOrThrow, readJsDoc } from './extract.ts';

export const SHAPES_SOURCE = 'packages/editing/src/deps/insert.ts';
const KINDS_NAME = 'KIT_INSERT_KINDS';
const DATA_NAME = 'KitInsertData';
const POSE_NAME = 'pose';

/** The row standing for a type's string index signature: data a caller adds under names of its own. */
export const EXTRA_DATA_ROW = '[key: string]';

export function extractShapes(project: Project, repoRoot: string): Record<string, ShapeSchema> {
  const sf = sourceFileOrThrow(project, resolve(repoRoot, SHAPES_SOURCE));
  const kindsDecl = sf.getVariableDeclarationOrThrow(KINDS_NAME);
  const kinds = kindsDecl.getDescendantsOfKind(SyntaxKind.StringLiteral).map((l) => l.getLiteralValue());
  const declared = sf.getInterface(DATA_NAME);

  const poseDecl = sf.getDescendantsOfKind(SyntaxKind.VariableDeclaration).find((d) => d.getName() === POSE_NAME);
  const poseInit = poseDecl?.getInitializer();
  const pose = poseInit ? propertiesOf(poseInit.getType(), poseInit) : [];

  const out: Record<string, ShapeSchema> = {};
  for (const kind of kinds) {
    const member = declared?.getProperty(kind);
    out[kind] = {
      id: kind,
      pose,
      data: member ? propertiesOf(member.getType(), member) : [],
      source: srcRef(member ?? kindsDecl, repoRoot),
      ...(member ? {} : { notes: `no \`${kind}\` entry in ${DATA_NAME} in ${SHAPES_SOURCE}` }),
    };
  }
  return out;
}

interface Merged {
  types: string[];
  optional: boolean;
  seen: number;
  doc?: string;
}

/**
 * The properties of `type` as `at` sees them. A union's members are merged, since the checker gives only the
 * properties they share: a property some member lacks is optional, and its type is the union of the members'. A
 * string index signature is a row of its own, {@link EXTRA_DATA_ROW}, which the checker's property list leaves out.
 */
function propertiesOf(type: Type, at: Node): readonly PropertyDescriptor[] {
  const members = type.isUnion() ? type.getUnionTypes() : [type];
  const byName = new Map<string, Merged>();
  const extra: string[] = [];
  for (const member of members) {
    for (const sym of member.getProperties()) {
      const decl = sym.getDeclarations()[0];
      const row = byName.get(sym.getName()) ?? { types: [], optional: false, seen: 0 };
      const text = definedText(sym.getTypeAtLocation(at), at);
      if (!row.types.includes(text)) row.types.push(text);
      row.optional ||= sym.isOptional();
      row.seen++;
      const doc = decl ? readJsDoc(decl) : undefined;
      if (doc && !row.doc) row.doc = doc;
      byName.set(sym.getName(), row);
    }
    const index = member.getStringIndexType();
    if (index) {
      const text = index.getText(at);
      if (!extra.includes(text)) extra.push(text);
    }
  }
  const rows: PropertyDescriptor[] = [...byName].map(([name, row]) => ({
    name,
    type: clipType(row.types.join(' | ')),
    optional: row.optional || row.seen < members.length,
    ...(row.doc ? { doc: row.doc } : {}),
  }));
  if (extra.length > 0) {
    rows.push({ name: EXTRA_DATA_ROW, type: clipType(extra.join(' | ')), optional: true, doc: "data the insert's caller adds" });
  }
  return rows;
}

/** A type's text without the `undefined` an optional property's type carries; `?` already says it. */
function definedText(type: Type, at: Node): string {
  if (!type.isUnion()) return type.getText(at);
  const kept = type.getUnionTypes().filter((t) => !t.isUndefined());
  return kept.length === type.getUnionTypes().length ? type.getText(at) : kept.map((t) => t.getText(at)).join(' | ');
}

function clipType(t: string): string {
  if (t.length <= 120) return t;
  return `${t.slice(0, 117)}...`;
}
