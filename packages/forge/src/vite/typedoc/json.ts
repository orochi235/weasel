/**
 * The parts of TypeDoc's JSON output (`typedoc --json`, its `JSONOutput` schema) forge reads, restated so forge
 * reads it with no TypeDoc installed.
 */

/** TypeDoc's `ReflectionKind` values. */
export const Kind = {
  Module: 2,
  Namespace: 4,
  Variable: 32,
  Function: 64,
  Class: 128,
  Interface: 256,
  Method: 2048,
  ConstructorSignature: 16384,
  TypeParameter: 131072,
  TypeAlias: 2097152,
} as const;

/** An inline tag's target: a reflection's id, a URL, or a name TypeDoc could not resolve. */
export type TdTarget = number | string | { packageName?: string; qualifiedName?: string };

export interface TdPart {
  kind: string;
  text: string;
  tag?: string;
  target?: TdTarget;
}

export interface TdComment {
  summary?: TdPart[];
  blockTags?: { tag: string; name?: string; content: TdPart[] }[];
}

export interface TdType {
  type: string;
  name?: string;
  value?: unknown;
  /** A reference's: a reflection's id in this project, else a description of a declaration outside it. */
  target?: unknown;
  typeArguments?: TdType[];
  types?: TdType[];
  elementType?: TdType;
  elements?: TdType[];
  element?: TdType;
  isOptional?: boolean;
  declaration?: TdReflection;
  queryType?: TdType;
  operator?: string;
  objectType?: TdType;
  indexType?: TdType;
  checkType?: TdType;
  extendsType?: TdType;
  trueType?: TdType;
  falseType?: TdType;
  head?: string;
  tail?: [TdType, string][];
  asserts?: boolean;
  targetType?: TdType;
  parameter?: string;
  parameterType?: TdType;
  templateType?: TdType;
  readonlyModifier?: '+' | '-';
  optionalModifier?: '+' | '-';
  /** A mapped type's `as` clause. */
  nameType?: TdType;
  /** A reference's, when it names a type parameter. */
  refersToTypeParameter?: boolean;
  /** An `infer`'s `extends` constraint. */
  constraint?: TdType;
}

export interface TdReflection {
  id: number;
  name: string;
  variant?: string;
  kind: number;
  flags?: { isOptional?: boolean; isReadonly?: boolean; isRest?: boolean; isAbstract?: boolean; isConst?: boolean };
  comment?: TdComment;
  sources?: { fileName: string }[];
  children?: TdReflection[];
  signatures?: TdReflection[];
  indexSignatures?: TdReflection[];
  getSignature?: TdReflection;
  setSignature?: TdReflection;
  parameters?: TdReflection[];
  typeParameters?: TdReflection[];
  /** A type parameter's constraint is its `type`. */
  type?: TdType;
  /** A type parameter's default. */
  default?: TdType;
  /** A type parameter's `in`, `out` or `in out`. */
  varianceModifier?: 'in' | 'out' | 'in out';
  /** A parameter's default, as source writes it. */
  defaultValue?: string;
  inheritedFrom?: TdType;
  /** A project's package, when TypeDoc read one package. */
  packageName?: string;
  /** A package's version, on the module for each package when TypeDoc read several. */
  packageVersion?: string;
  /** A class's or interface's `extends`. */
  extendedTypes?: TdType[];
  /** A re-export's (variant `reference`): the id of the reflection it names. */
  target?: number;
}

/**
 * What a link names, and where it is. `modules` holds the names of the modules it is in, outermost first, a module's own
 * last. `name` is an export's or a namespace's own, after those of the namespaces it is in: `Widgets.Dial`.
 */
export type TypedocTarget =
  | { kind: 'export'; modules: string[]; name: string }
  | { kind: 'namespace'; modules: string[]; name: string }
  | { kind: 'module'; modules: string[] };

/** The page documenting an export, a namespace, or a module, or undefined for one with none. */
export type TypedocHref = (target: TypedocTarget) => string | undefined;

/** A project's reflections by id. */
export interface TdIndex {
  byId: Map<number, TdReflection>;
  /** What a link to each one names: the export it is declared in, or the namespace or module it is. */
  exportOf: Map<number, TypedocTarget>;
  /** The exports themselves, which are what a component is looked up among. */
  exports: TdReflection[];
  /** The package each export was documented as part of, by the export's id, where TypeDoc says. */
  packageOf: Map<number, string>;
}

/** A scoped package's name, `@scope/name`, which a file's module takes only from a `@module` tag naming its package. */
const SCOPED_PACKAGE = /^@[^/\s]+\/[^/\s]+$/;

export function indexProject(project: TdReflection): TdIndex {
  const index: TdIndex = { byId: new Map(), exportOf: new Map(), exports: [], packageOf: new Map() };
  const references: TdReflection[] = [];
  const walk = (container: TdReflection, modules: string[], prefix: string, pkg: string | undefined) => {
    for (const child of container.children ?? []) {
      if (child.kind === Kind.Module) {
        // TypeDoc gives an entry point's module its file as a source, and a package's module none.
        const named = !child.sources?.length || SCOPED_PACKAGE.test(child.name);
        const own = modules.length === 0 && named ? child.name : pkg;
        const inside = [...modules, child.name];
        index.byId.set(child.id, child);
        index.exportOf.set(child.id, { kind: 'module', modules: inside });
        walk(child, inside, '', own);
        continue;
      }
      const name = prefix + child.name;
      if (child.kind === Kind.Namespace) {
        index.byId.set(child.id, child);
        index.exportOf.set(child.id, { kind: 'namespace', modules, name });
        walk(child, modules, `${name}.`, pkg);
        continue;
      }
      if (child.variant === 'reference') {
        references.push(child);
        continue;
      }
      index.exports.push(child);
      if (pkg !== undefined) index.packageOf.set(child.id, pkg);
      const target: TypedocTarget = { kind: 'export', modules, name };
      for (const nested of reflectionsUnder(child)) {
        index.byId.set(nested.id, nested);
        index.exportOf.set(nested.id, target);
      }
    }
  };
  walk(project, [], '', project.packageName);
  // A re-export's id stands for what it re-exports, which may itself be a re-export, for a link and a type alike.
  for (let linked = true; linked; ) {
    linked = false;
    for (const reference of references) {
      const from = reference.target;
      const to = from === undefined ? undefined : index.exportOf.get(from);
      if (from === undefined || !to || index.exportOf.has(reference.id)) continue;
      index.exportOf.set(reference.id, to);
      const declared = index.byId.get(from);
      if (declared) index.byId.set(reference.id, declared);
      linked = true;
    }
  }
  return index;
}

/** A reflection and every reflection declared inside it: members, signatures, parameters and inline types. */
function reflectionsUnder(value: unknown, found: TdReflection[] = []): TdReflection[] {
  if (Array.isArray(value)) {
    for (const item of value) reflectionsUnder(item, found);
  } else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.id === 'number' && typeof record.variant === 'string') found.push(record as unknown as TdReflection);
    // A reference's `target` names some other reflection, and only what is nested here belongs to this one; a type
    // operator's `target` is its operand, nested here.
    const named = record.type === 'reference' || record.variant === 'reference';
    for (const key of Object.keys(record)) {
      if (key !== 'target' || !named) reflectionsUnder(record[key], found);
    }
  }
  return found;
}
