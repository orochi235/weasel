/**
 * One package's API reference as the site draws it. `scripts/build-reference.ts`
 * reads TypeDoc's JSON into this shape, with every type already written out as
 * code and every comment already rendered, so the page that shows it walks no
 * type tree and parses no markdown.
 */
import type { MarkdownBlock } from './markdown';

/** A run of code, or a name in it that links to that export's page (`to` is a site hash). */
export type CodeToken = string | { readonly text: string; readonly to: string };
export type Code = readonly CodeToken[];
export type Prose = readonly MarkdownBlock[];

export interface ReferenceParam {
  name: string;
  type: Code;
  /** Marked `?`. Never set on a rest parameter. */
  optional: boolean;
  /** A rest parameter, `...paths`: callers pass its elements as separate arguments. */
  rest: boolean;
  doc: Prose;
}

/** Something callable: one overload of a function, a method, or a constructor. */
export interface ReferenceSignature {
  /** The declaration as it would be written: `function clamp(x: number): number`. */
  code: Code;
  doc: Prose;
  params: ReferenceParam[];
  /** `null` where there is nothing to say: a constructor, or a `void` with no `@returns`. */
  returns: { type: Code; doc: Prose } | null;
}

export type MemberKind = 'constructor' | 'property' | 'method' | 'accessor' | 'index' | 'call' | 'value';

/** One line of an interface, a class, an object type, or an enum. */
export interface ReferenceMember extends Partial<Pick<ReferenceSignature, 'params' | 'returns'>> {
  name: string;
  kind: MemberKind;
  code: Code;
  doc: Prose;
  /** The type this member is inherited from, when it is not declared here. */
  inheritedFrom?: Code;
}

interface SymbolBase {
  name: string;
  /** The comment's first sentence as inline markdown, for a list of exports. */
  summary: string;
  doc: Prose;
  /** Set when the export is marked `@deprecated`; holds what the tag says. */
  deprecated?: Prose;
  /** Where it is declared, and that line on the repository's host when TypeDoc knew it. */
  source?: { file: string; line: number; url?: string };
}

export interface FunctionSymbol extends SymbolBase {
  kind: 'function';
  signatures: ReferenceSignature[];
}

/** An interface, a type alias, a variable, or an enum: a declaration and, where it has them, members. */
export interface TypeSymbol extends SymbolBase {
  kind: 'interface' | 'type' | 'variable' | 'enum';
  code: Code;
  members: ReferenceMember[];
}

export interface ClassSymbol extends SymbolBase {
  kind: 'class';
  code: Code;
  members: ReferenceMember[];
}

/** An export this package passes along from the package that declares it. */
export interface AliasSymbol extends SymbolBase {
  kind: 'alias';
  /** The declaring export's page, or `null` when the reference does not document it. */
  to: string | null;
}

export type ReferenceSymbol = FunctionSymbol | TypeSymbol | ClassSymbol | AliasSymbol;
export type SymbolKind = ReferenceSymbol['kind'];

/** One entry of a package's `exports` map: the root, or a subpath. */
export interface ReferenceModule {
  /** The subpath, `booleans`; empty for the root entry. */
  name: string;
  /** What a consumer imports it by, `@weasel-js/geom/booleans`. */
  specifier: string;
  doc: Prose;
  /**
   * The exports under their headings, in TypeDoc's order. `kinds` are the declarations of the name the
   * heading holds: a kind group holds one of a name that is both a type and a value, a category may hold both.
   */
  groups: { title: string; exports: { name: string; kinds: SymbolKind[] }[] }[];
  symbols: ReferenceSymbol[];
}

export interface PackageReference {
  /** Unscoped name, `geom`. */
  package: string;
  specifier: string;
  /** The root entry first. */
  modules: ReferenceModule[];
}

/**
 * The reference is fetched, so the page checks it is one before drawing any of it. Each object's check
 * is spelled out per key of its type (`Fields<T>`), so adding a field to a type above fails to compile
 * until its check is written here.
 */
type Check = (value: unknown) => boolean;
type Fields<T> = { readonly [K in keyof Required<T>]: Check };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString: Check = (v) => typeof v === 'string';
const isNumber: Check = (v) => typeof v === 'number';
const isBoolean: Check = (v) => typeof v === 'boolean';
const optional = (check: Check): Check => (v) => v === undefined || check(v);
const nullable = (check: Check): Check => (v) => v === null || check(v);
const arrayOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check);
const oneOf = <T extends string>(names: Readonly<Record<T, true>>): Check =>
  (v) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(names, v);
const shape = <T>(fields: Fields<T>): Check => {
  const checks = Object.entries(fields as unknown as Record<string, Check>);
  return (v) => isRecord(v) && checks.every(([key, check]) => check(v[key]));
};
/** A union told apart by its `kind`: the check its `kind` names. */
const byKind = <K extends string>(checks: Readonly<Record<K, Check>>): Check => (v) =>
  isRecord(v) && typeof v.kind === 'string' && Object.prototype.hasOwnProperty.call(checks, v.kind)
  && checks[v.kind as K](v);

const isProse = arrayOf(byKind<MarkdownBlock['kind']>({
  html: shape<Extract<MarkdownBlock, { kind: 'html' }>>({ kind: isString, html: isString }),
  code: shape<Extract<MarkdownBlock, { kind: 'code' }>>({ kind: isString, code: isString, language: isString }),
}));
const isCode = arrayOf((v) => isString(v) || shape<Exclude<CodeToken, string>>({ text: isString, to: isString })(v));

const isParam = shape<ReferenceParam>({ name: isString, type: isCode, optional: isBoolean, rest: isBoolean, doc: isProse });
const isReturns = nullable(shape<NonNullable<ReferenceSignature['returns']>>({ type: isCode, doc: isProse }));
const isSignature = shape<ReferenceSignature>({ code: isCode, doc: isProse, params: arrayOf(isParam), returns: isReturns });

const MEMBER_KINDS: Record<MemberKind, true> = {
  constructor: true, property: true, method: true, accessor: true, index: true, call: true, value: true,
};
const isMember = shape<ReferenceMember>({
  name: isString,
  kind: oneOf(MEMBER_KINDS),
  code: isCode,
  doc: isProse,
  params: optional(arrayOf(isParam)),
  returns: optional(isReturns),
  inheritedFrom: optional(isCode),
});

const base: Fields<SymbolBase> = {
  name: isString,
  summary: isString,
  doc: isProse,
  deprecated: optional(isProse),
  source: optional(shape<NonNullable<SymbolBase['source']>>({ file: isString, line: isNumber, url: optional(isString) })),
};
const typeSymbol = shape<TypeSymbol>({ ...base, kind: isString, code: isCode, members: arrayOf(isMember) });
const SYMBOL_CHECKS: Record<SymbolKind, Check> = {
  function: shape<FunctionSymbol>({ ...base, kind: isString, signatures: arrayOf(isSignature) }),
  interface: typeSymbol,
  type: typeSymbol,
  variable: typeSymbol,
  enum: typeSymbol,
  class: shape<ClassSymbol>({ ...base, kind: isString, code: isCode, members: arrayOf(isMember) }),
  alias: shape<AliasSymbol>({ ...base, kind: isString, to: nullable(isString) }),
};
const SYMBOL_KINDS = Object.fromEntries(Object.keys(SYMBOL_CHECKS).map((k) => [k, true])) as Record<SymbolKind, true>;

type Group = ReferenceModule['groups'][number];
const isModule = shape<ReferenceModule>({
  name: isString,
  specifier: isString,
  doc: isProse,
  groups: arrayOf(shape<Group>({
    title: isString,
    exports: arrayOf(shape<Group['exports'][number]>({ name: isString, kinds: arrayOf(oneOf(SYMBOL_KINDS)) })),
  })),
  symbols: arrayOf(byKind(SYMBOL_CHECKS)),
});

/** True when `value` is a `PackageReference` all the way down. */
export const isPackageReference = shape<PackageReference>({
  package: isString,
  specifier: isString,
  modules: arrayOf(isModule),
}) as (value: unknown) => value is PackageReference;
