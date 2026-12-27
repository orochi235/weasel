import { createRequire } from 'node:module';
import type ts from 'typescript';
import { setOwn } from './ownKeys.ts';
import type { ArgShape, ArgType } from '../csf/argsToSchema.ts';
import type { ApiTable, ApiTypeRef } from '../story/api.ts';
import { apiTable, type ReadApi } from './apiTable.ts';
import { componentOf, type FoundComponent, metaComponentOf } from './componentOf.ts';
import { propsOf } from './componentProps.ts';
import { createProjectConfigs, type ProjectConfig } from './tsProjects.ts';
import { typeRefsIn } from './typeDefs.ts';
import { createTypeSources } from './typeSources.ts';

/** What a story file's component takes, as argTypes, and the files its props are declared in. */
export interface PropTable {
  argTypes: Record<string, ArgType>;
  sources: string[];
}

export interface PropReader {
  /** The props of the component `file`'s default export names; null when it names none. */
  read(file: string): PropTable | null;
  /**
   * The API of the component `file`'s default export names, or else of the import named `fallback`; null when
   * neither names one.
   */
  api(file: string, fallback?: string): ReadApi | null;
  /** The references in a type's `text` to the definitions in `types`, for text the API did not come with. */
  typeRefs(text: string, types: ApiTable['types']): ApiTypeRef[];
}

/** React's own declarations and TypeScript's libraries: every DOM attribute and event handler an element takes. */
const PLATFORM = /[\\/]node_modules[\\/](@types[\\/]react(-dom)?|typescript)[\\/]/;

/** Narrows which props get a control. */
export interface PropControlsOptions {
  /**
   * Leaves out a prop declared in a file this answers true for, given the file's absolute path. Props that React's
   * types or TypeScript's libraries declare are always left out.
   */
  skip?: (declaredIn: string) => boolean;
}

// Not `import()`: a dev config reloaded through vite's module runner can no longer load lazily (docs/traps/build-dev.md).
const requireTypeScript = () => createRequire(import.meta.url)('typescript') as typeof ts;

/**
 * Reads component props through the project's own TypeScript, so a prop's type is what the compiler resolves it to,
 * under the tsconfig tsserver would open the story in. `stories` are the programs' roots, beside the declaration files
 * each config includes, named up front so each program is built once. Null without `typescript`, or
 * with TypeScript 7, which has no compiler API.
 */
export async function createPropReader(
  root: string,
  stories: () => readonly string[],
  { skip }: PropControlsOptions = {},
  loadTypeScript: () => typeof ts = requireTypeScript,
): Promise<PropReader | null> {
  const platform = (file: string) => PLATFORM.test(file);
  const skipped = (file: string) => platform(file) || skip?.(file) === true;
  let tsm: typeof ts;
  try {
    tsm = loadTypeScript();
  } catch {
    return null;
  }
  if (typeof tsm.createLanguageService !== 'function') return null;
  const { sys } = tsm;
  const configs = createProjectConfigs(tsm, root, (configured) => ({
    jsx: tsm.JsxEmit.ReactJSX,
    moduleResolution: tsm.ModuleResolutionKind.Bundler,
    module: tsm.ModuleKind.ESNext,
    target: tsm.ScriptTarget.ESNext,
    strict: true,
    ...configured,
    allowJs: true,
    noEmit: true,
    skipLibCheck: true,
  }));
  const registry = tsm.createDocumentRegistry();
  /** One language service per config, as tsserver keeps one per project; dropped when a config changes. */
  const services = new Map<ProjectConfig, ts.LanguageService>();
  const serviceFor = (config: ProjectConfig): ts.LanguageService => {
    const held = services.get(config);
    if (held) return held;
    const host: ts.LanguageServiceHost = {
      getScriptFileNames: () => [...stories().filter((story) => configs.configFor(story) === config), ...config.declarations],
      getScriptVersion: (file) => String(sys.getModifiedTime?.(file)?.getTime() ?? 0),
      getScriptSnapshot: (file) => {
        const text = sys.readFile(file);
        return text === undefined ? undefined : tsm.ScriptSnapshot.fromString(text);
      },
      getCurrentDirectory: () => root,
      getCompilationSettings: () => config.options,
      getDefaultLibFileName: tsm.getDefaultLibFilePath,
      fileExists: sys.fileExists,
      readFile: sys.readFile,
      readDirectory: sys.readDirectory,
      directoryExists: sys.directoryExists,
      getDirectories: sys.getDirectories,
    };
    const service = tsm.createLanguageService(host, registry);
    services.set(config, service);
    return service;
  };

  const sourceOf = (file: string) => {
    if (configs.refresh()) {
      // The registry they share outlives them, and holds each one's files until it is disposed.
      for (const service of services.values()) service.dispose();
      services.clear();
    }
    const config = configs.configFor(file);
    const program = serviceFor(config).getProgram();
    const source = program?.getSourceFile(file);
    if (!program || !source) return null;
    const checker = program.getTypeChecker();
    // The module forge's own `meta` and `story` are read from, so a callee re-exporting them can be matched to them.
    const forgeFile = tsm.resolveModuleName('@weasel-js/forge', file, config.options, sys).resolvedModule?.resolvedFileName;
    const forgeSource = forgeFile ? program.getSourceFile(forgeFile) : undefined;
    return { checker, source, forge: forgeSource && checker.getSymbolAtLocation(forgeSource) };
  };

  return {
    read(file) {
      const found = sourceOf(file);
      if (!found) return null;
      const { checker, source, forge } = found;
      const component = metaComponentOf(tsm, checker, source, forge);
      return component?.props ? propTable(tsm, checker, component.props, component.written, source, skipped) : null;
    },
    api(file, fallback) {
      const found = sourceOf(file);
      if (!found) return null;
      const { checker, source, forge } = found;
      const component = componentOf(tsm, checker, source, fallback, forge);
      if (!component) return null;
      return apiTable({ tsm, checker, at: source, skipped, platform }, component.declaration, component.props);
    },
    typeRefs: (text, types = {}) => typeRefsIn(tsm, text, new Set(Object.keys(types))),
  };
}

/** What reading one story file's props needs at every level of a prop's type. */
interface Reading {
  tsm: typeof ts;
  checker: ts.TypeChecker;
  at: ts.SourceFile;
  skipped: (file: string) => boolean;
  sources: Set<string>;
}

/**
 * An argType for each prop a control can edit: a boolean, a string or a union of a string with other scalars, a number,
 * a union with string literals in it, or an array, object or union of objects built of those.
 */
function propTable(
  tsm: typeof ts,
  checker: ts.TypeChecker,
  props: ts.Type,
  written: FoundComponent['written'],
  at: ts.SourceFile,
  skipped: (file: string) => boolean,
): PropTable {
  const argTypes: Record<string, ArgType> = {};
  const reading: Reading = { tsm, checker, at, skipped, sources: new Set() };
  const typeSources = createTypeSources(tsm, checker);
  for (const declaration of written.props) typeSources.follow(declaration);
  for (const node of written.component) typeSources.followComponent(node);
  for (const { symbol: prop, own, shared } of propsOf(checker, props)) {
    const files = declaredIn(prop);
    if (files.length > 0 && files.every(skipped)) continue;
    const typeOf = (symbol: ts.Symbol) => checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(symbol, at));
    // Recorded whether or not the prop gets a control: an edit to where it or its type is declared could give it one.
    for (const symbol of own) {
      for (const declaration of symbol.getDeclarations() ?? []) typeSources.follow(declaration);
      recordTypeOf(reading, typeOf(symbol));
    }
    const type = typeOf(prop);
    if (!membersAgree(reading, type, own.map(typeOf), shared)) continue;
    const argType = controlFor(reading, type, () => writtenOrder(tsm, checker, prop));
    if (!argType) continue;
    const description = tsm.displayPartsToString(prop.getDocumentationComment(checker)).replace(/\s+/g, ' ').trim();
    setOwn(argTypes, prop.getName(), description ? { ...argType, description } : argType);
  }
  return { argTypes, sources: [...new Set([...typeSources.files, ...reading.sources])] };
}

/**
 * Whether a control fit to `type`, a prop's across a union of prop types, suits every member declaring it, `each` as
 * that member types it. Members that differ get none, rather than one offering a value some member refuses, except where
 * every member pins the prop to one value: choosing it is how a story picks the member. A member typing it `never`
 * takes no value, so has no say.
 */
function membersAgree({ tsm, checker }: Reading, type: ts.Type, each: readonly ts.Type[], shared: boolean): boolean {
  if (shared && each.every((theirs) => theirs.flags & tsm.TypeFlags.Literal && !theirs.isUnion())) return true;
  const taking = each.filter((theirs) => !(theirs.flags & tsm.TypeFlags.Never));
  return taking.every((theirs) => checker.isTypeAssignableTo(theirs, type) && checker.isTypeAssignableTo(type, theirs));
}

const declaredIn = (symbol: ts.Symbol): string[] =>
  (symbol.getDeclarations() ?? []).map((declaration) => declaration.getSourceFile().fileName);

const IN_PACKAGES = /[\\/]node_modules[\\/]/;

function record({ sources }: Reading, files: readonly string[]): void {
  for (const file of files) if (!IN_PACKAGES.test(file)) sources.add(file);
}

/**
 * Records the files declaring `type`'s alias and each union member's alias or own symbol, for a type the checker inferred:
 * one that is written out is followed by `createTypeSources`.
 */
function recordTypeOf(reading: Reading, type: ts.Type): void {
  for (const part of type.isUnion() ? [type, ...type.types] : [type]) {
    for (const symbol of [part.aliasSymbol, part.getSymbol()]) if (symbol) record(reading, declaredIn(symbol));
  }
}

function controlFor(reading: Reading, type: ts.Type, written: () => string[] | null): ArgType | null {
  const { TypeFlags } = reading.tsm;
  const parts = type.isUnion() ? type.types : [type];
  const booleans = booleanParts(reading, parts);
  if (booleans !== 'none') return booleans === 'both' ? { control: { type: 'boolean' } } : null;
  if (textLike(reading, parts)) return { control: { type: 'text' } };
  if (type.flags & TypeFlags.Number) return { control: { type: 'number' } };
  // No control type: the options alone make it a select, and a story's own argType may still say radio.
  const options = literalsOf(reading, parts);
  if (options.length > 1) {
    const order = written();
    const same = order?.length === options.length && options.every((option) => order.includes(option));
    return { options: same ? order : options };
  }
  const shape = shapeOf(reading, type, 0);
  return shape && shape.name !== 'enum' && !Object.hasOwn(SCALARS, shape.name) ? { control: 'object', type: shape } : null;
}

const SCALARS = { boolean: true, string: true, number: true };

/**
 * Whether `parts` are all boolean, and if so whether they admit both values: a lone `true` or `false` leaves a toggle
 * nothing to choose, and its other value is one the type refuses.
 */
function booleanParts({ tsm, checker }: Reading, parts: readonly ts.Type[]): 'none' | 'one' | 'both' {
  if (!parts.every((part) => part.flags & tsm.TypeFlags.BooleanLike)) return 'none';
  if (parts.some((part) => part.flags & tsm.TypeFlags.Boolean)) return 'both';
  const values = new Set(parts.map((part) => checker.typeToString(part)));
  return values.has('true') && values.has('false') ? 'both' : 'one';
}

/** A string with nothing beside it that text could not stand for: a `ReactNode`, which also takes elements, has no
 *  text control, since a story's text would never be what the prop draws. */
function textLike({ tsm }: Reading, parts: readonly ts.Type[]): boolean {
  return parts.some((part) => part.flags & tsm.TypeFlags.String) && !parts.some((part) => part.flags & tsm.TypeFlags.Object);
}

function literalsOf({ tsm }: Reading, parts: readonly ts.Type[]): string[] {
  return parts.filter((part) => part.flags & tsm.TypeFlags.StringLiteral).map((part) => (part as ts.StringLiteralType).value);
}

/** Deep enough for a list of objects holding a union of objects; past it, a type is left to the story's own argType. */
const MAX_DEPTH = 4;

/**
 * The shape of a value of `type`, made of parts a control can edit; null when a part it needs has none. An object
 * type declared in a dependency, or one that is callable or open to any key, is opaque: its fields do not say what it
 * holds.
 */
function shapeOf(reading: Reading, type: ts.Type, depth: number): ArgShape | null {
  const { tsm, checker } = reading;
  const { TypeFlags } = tsm;
  if (depth > MAX_DEPTH) return null;
  recordTypeOf(reading, type);
  const whole = checker.getNonNullableType(type);
  const parts = whole.isUnion() ? whole.types : [whole];
  if (parts.length === 0) return null;
  const booleans = booleanParts(reading, parts);
  if (booleans !== 'none') return booleans === 'both' ? { name: 'boolean' } : null;
  if (textLike(reading, parts)) return { name: 'string' };
  if (whole.flags & TypeFlags.Number) return { name: 'number' };
  const literals = literalsOf(reading, parts);
  if (literals.length === parts.length || literals.length > 1) return { name: 'enum', value: literals };
  if (parts.length > 1) {
    const members = parts.map((part) => shapeOf(reading, part, depth + 1));
    return members.every((member) => member?.name === 'object') ? { name: 'union', value: members as ArgShape[] } : null;
  }
  if (checker.isArrayType(whole)) {
    const [item] = checker.getTypeArguments(whole as ts.TypeReference);
    const shape = item && shapeOf(reading, item, depth + 1);
    return shape ? { name: 'array', value: shape } : null;
  }
  if (checker.isTupleType(whole)) return tupleShape(reading, whole as ts.TupleTypeReference, depth);
  if (!(whole.flags & (TypeFlags.Object | TypeFlags.Intersection))) return null;
  if (whole.getCallSignatures().length > 0 || whole.getConstructSignatures().length > 0) return null;
  if (checker.getIndexInfosOfType(whole).length > 0) return null;
  const declared = (whole.getSymbol() ?? whole.aliasSymbol)?.getDeclarations() ?? [];
  if (declared.some((declaration) => IN_PACKAGES.test(declaration.getSourceFile().fileName))) return null;
  const fields: Record<string, ArgShape> = {};
  for (const prop of checker.getPropertiesOfType(whole)) {
    const files = declaredIn(prop);
    if (files.some((file) => IN_PACKAGES.test(file) || reading.skipped(file))) return null;
    const field = shapeOf(reading, checker.getTypeOfSymbolAtLocation(prop, reading.at), depth + 1);
    if (field) setOwn(fields, prop.getName(), field);
    else if (!(prop.flags & tsm.SymbolFlags.Optional)) return null;
    record(reading, files);
  }
  return Object.keys(fields).length > 0 ? { name: 'object', value: fields } : null;
}

/** A tuple whose items share one shape, as an array holding as many of them as the tuple admits. */
function tupleShape(reading: Reading, tuple: ts.TupleTypeReference, depth: number): ArgShape | null {
  const { ElementFlags } = reading.tsm;
  const { elementFlags, minLength } = tuple.target;
  // What a spread of an unknown tuple holds is not known.
  if (elementFlags.some((flags) => flags & ElementFlags.Variadic)) return null;
  const items = reading.checker.getTypeArguments(tuple).map((item) => shapeOf(reading, item, depth + 1));
  const [first] = items;
  // eslint-disable-next-line no-restricted-syntax -- node loads this plugin from source, so it imports no package; one builder made every shape.
  const same = first && items.every((item) => JSON.stringify(item) === JSON.stringify(first));
  if (!same) return null;
  const open = elementFlags.some((flags) => flags & ElementFlags.Rest);
  return { name: 'array', value: first, min: minLength, ...(open ? {} : { max: elementFlags.length }) };
}

/**
 * A prop's string literals in the order its type is written in, following a plain alias to where it is spelled out.
 * Null when any part of the type is computed.
 */
function writtenOrder(tsm: typeof ts, checker: ts.TypeChecker, prop: ts.Symbol): string[] | null {
  const [declaration, ...others] = prop.getDeclarations() ?? [];
  if (!declaration || others.length > 0) return null;
  if (!tsm.isPropertySignature(declaration) && !tsm.isPropertyDeclaration(declaration)) return null;
  /** The nodes on the path being read: a cycle stops there, while an alias two branches name is read by each. */
  const open = new Set<ts.Node>();
  const literals = (node: ts.TypeNode | undefined): string[] | null => {
    if (!node || open.has(node)) return null;
    open.add(node);
    try {
      return literalsAt(node);
    } finally {
      open.delete(node);
    }
  };
  const literalsAt = (node: ts.TypeNode): string[] | null => {
    if (tsm.isParenthesizedTypeNode(node)) return literals(node.type);
    if (tsm.isLiteralTypeNode(node)) {
      if (node.literal.kind === tsm.SyntaxKind.NullKeyword) return [];
      return tsm.isStringLiteralLike(node.literal) ? [node.literal.text] : null;
    }
    if (node.kind === tsm.SyntaxKind.UndefinedKeyword) return [];
    if (tsm.isUnionTypeNode(node)) {
      const parts = node.types.map(literals);
      return parts.every((part) => part !== null) ? [...new Set(parts.flat())] : null;
    }
    if (tsm.isTypeReferenceNode(node) && !node.typeArguments) {
      const named = checker.getSymbolAtLocation(node.typeName);
      const target = named && named.flags & tsm.SymbolFlags.Alias ? checker.getAliasedSymbol(named) : named;
      const [alias, ...rest] = target?.getDeclarations() ?? [];
      if (alias && rest.length === 0 && tsm.isTypeAliasDeclaration(alias) && !alias.typeParameters) {
        return literals(alias.type);
      }
      // An interface or class holds no string literal of its own.
      if (target && target.flags & (tsm.SymbolFlags.Interface | tsm.SymbolFlags.Class)) return [];
    }
    return null;
  };
  return literals(declaration.type);
}
