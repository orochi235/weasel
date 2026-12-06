import type * as t from '@babel/types';
import type { StoryViewport } from '../protocol/messages.ts';
import { storyId, storyNameFromExport } from '../story/ids.ts';
import type { IndexEntry } from '../story/types.ts';
import { messageOf } from '../messageOf.ts';
import {
  type Bindings,
  calleeOf,
  defaultExportOf,
  dottedName,
  docOf,
  exportedName,
  isDefaultExport,
  isPrimitiveValue,
  isUndefined,
  objectOf,
  parseFile,
  prop,
  stringLiteral,
  stringOf,
  stringsOf,
  valueOf,
  uncast,
  type Wrappers,
} from './ast.ts';
import { bindingsOf } from './topLevel.ts';
import { type Foreign, mayBeStory } from './nativeExports.ts';

/**
 * The stories `code` declares, in source order, without running it. `file` is absolute; `autoTitle` titles a meta
 * that names none. `wrappers` adds locals known to be forge's `meta` or `story` though imported from elsewhere, and
 * `foreign` says what a native file's other imports are, where something followed them.
 */
export function indexFile(
  code: string,
  file: string,
  autoTitle: string,
  wrappers: Wrappers = new Map(),
  foreign?: Foreign,
): IndexEntry[] {
  try {
    return indexProgram(parseFile(code, file), file, autoTitle, wrappers, foreign);
  } catch (err) {
    throw new Error(`${file}: ${messageOf(err)}`, { cause: err });
  }
}

/** An import that a story file's default export or a named export is a call to. */
export interface ForeignCallee {
  /** The callee as written: the import's local, or `ns.name` for a member of a namespace import. */
  local: string;
  spec: string;
  imported: string;
}

/**
 * The imports, from anywhere but `@weasel-js/forge`, that the default export or a named export is a call to. Any of
 * them may be forge's `meta` or `story` re-exported through another module, which only resolving it can tell.
 */
export function foreignCallees(code: string, file: string): ForeignCallee[] {
  try {
    return foreignCalleesOf(parseFile(code, file));
  } catch (err) {
    throw new Error(`${file}: ${messageOf(err)}`, { cause: err });
  }
}

/** `foreignCallees`, of a program already parsed. */
export function foreignCalleesOf(program: t.Program): ForeignCallee[] {
  const { bindings } = scan(program, new Map());
  const imported = new Map<string, ForeignCallee>();
  const namespaces = new Map<string, string>();
  const exported: (t.Node | null | undefined)[] = [];
  for (const stmt of program.body) {
    if (stmt.type === 'ImportDeclaration' && stmt.importKind !== 'type' && stmt.source.value !== '@weasel-js/forge') {
      for (const spec of stmt.specifiers) {
        if (spec.type === 'ImportNamespaceSpecifier') namespaces.set(spec.local.name, stmt.source.value);
        if (spec.type === 'ImportNamespaceSpecifier' || (spec.type === 'ImportSpecifier' && spec.importKind === 'type')) continue;
        const name = spec.type === 'ImportDefaultSpecifier' ? 'default' : exportedName(spec.imported);
        imported.set(spec.local.name, { local: spec.local.name, spec: stmt.source.value, imported: name });
      }
    }
    if (stmt.type === 'ExportDefaultDeclaration') exported.push(stmt.declaration);
    if (stmt.type !== 'ExportNamedDeclaration' || stmt.exportKind === 'type') continue;
    if (stmt.declaration?.type === 'VariableDeclaration') exported.push(...stmt.declaration.declarations.map((d) => d.init));
    if (stmt.source) continue;
    for (const spec of stmt.specifiers) if (spec.type === 'ExportSpecifier') exported.push(bindings.get(exportedName(spec.local)));
  }
  const found = new Map<string, ForeignCallee>();
  for (const node of exported) {
    const callee = calleeOf(node ?? undefined, bindings) ?? '';
    const [ns = '', member] = callee.split('.');
    const from = member === undefined ? undefined : namespaces.get(ns);
    const hit = from === undefined ? imported.get(callee) : { local: callee, spec: from, imported: member as string };
    if (hit) found.set(hit.local, hit);
  }
  return [...found.values()];
}

/** The program's top-level bindings, its callees that are forge's `meta` or `story`, and every name it imports. */
export function scan(program: t.Program, extra: Wrappers): { bindings: Bindings; wrappers: Map<string, 'meta' | 'story'>; imports: Set<string> } {
  const wrappers = new Map(extra);
  const imports = new Set<string>();
  for (const stmt of program.body) {
    if (stmt.type === 'ImportDeclaration') for (const spec of stmt.specifiers) imports.add(spec.local.name);
    if (stmt.type === 'ImportDeclaration' && stmt.source.value === '@weasel-js/forge') {
      for (const spec of stmt.specifiers) {
        if (spec.type === 'ImportNamespaceSpecifier') {
          wrappers.set(`${spec.local.name}.meta`, 'meta');
          wrappers.set(`${spec.local.name}.story`, 'story');
        }
        const name = spec.type === 'ImportSpecifier' ? exportedName(spec.imported) : undefined;
        if (name === 'meta' || name === 'story') wrappers.set(spec.local.name, name);
      }
    }
  }
  return { bindings: bindingsOf(program), wrappers, imports };
}

export function indexProgram(program: t.Program, file: string, autoTitle: string, extra: Wrappers, foreign?: Foreign): IndexEntry[] {
  const { bindings, wrappers, imports } = scan(program, extra);

  const metaNode = defaultExportOf(program, bindings);
  let metaDoc: string | undefined;
  // `local`: the binding exported, which CSF2 assignments name. `from`: re-exported from another module, so there is no node to read here.
  const exported: { name: string; local: string; node: t.Node | undefined; doc: string | undefined; from?: boolean }[] = [];
  for (const stmt of program.body) {
    if (stmt.type === 'ExportDefaultDeclaration') metaDoc = docOf(stmt);
    if (stmt.type !== 'ExportNamedDeclaration' || stmt.exportKind === 'type') continue;
    const doc = docOf(stmt);
    const decl = stmt.declaration;
    if (decl?.type === 'VariableDeclaration') {
      for (const d of decl.declarations) {
        if (d.id.type === 'Identifier') exported.push({ name: d.id.name, local: d.id.name, node: d.init ?? undefined, doc: docOf(d) ?? doc });
      }
    } else if (decl?.type === 'FunctionDeclaration' && decl.id) {
      exported.push({ name: decl.id.name, local: decl.id.name, node: decl, doc });
    }
    for (const spec of stmt.specifiers) {
      if (spec.type !== 'ExportSpecifier' || spec.exportKind === 'type') continue;
      const name = exportedName(spec.exported);
      const local = exportedName(spec.local);
      const node = stmt.source ? undefined : bindings.get(local);
      if (name === 'default') metaDoc ??= doc;
      else if (stmt.source) exported.push({ name, local, node, doc, from: true });
      // An import exported as it stands is read as the identifier it is, which is what `foreign` is asked about.
      else exported.push({ name, local, node: node ?? (spec.local.type === 'Identifier' ? spec.local : undefined), doc });
    }
  }
  if (!metaNode && !program.body.some(isDefaultExport)) return [];
  const assigned = assignedProps(program);

  const meta = objectOf(metaNode, bindings, wrappers);
  const title = stringOf(prop(meta, 'title', bindings, wrappers), bindings) || autoTitle;
  const metaId = stringOf(prop(meta, 'id', bindings, wrappers), bindings) || undefined;
  const include = storyFilter(meta, 'includeStories', bindings, wrappers);
  const exclude = storyFilter(meta, 'excludeStories', bindings, wrappers);
  const componentNode = uncast(prop(meta, 'component', bindings, wrappers));
  const componentName = componentNode && dottedName(componentNode);
  const metaIsolate = isolateOf(meta, bindings, wrappers, 'default');
  const metaTags = tagsOf(meta, bindings, wrappers);
  const native = wrappers.has(calleeOf(metaNode, bindings) ?? '');

  return inNamedExportsOrder(exported, bindings)
    .filter(({ name }) => (!include || include(name)) && (!exclude || !exclude(name)))
    // The loader takes only an object or a function from a CSF file.
    .filter((e) => native || !isPrimitiveValue(e.node, bindings))
    .filter((e) => !native || (e.from ? (foreign?.reexport(e.name) ?? true) : mayBeStory(e.node, { bindings, wrappers, imports, foreign })))
    .map(({ name, local, node, doc, from }) => {
      const spec = withAssigned(objectOf(node, bindings, wrappers), from ? undefined : assigned.get(local));
      const isolate = isolateOf(spec, bindings, wrappers, name) ?? metaIsolate;
      const tags = combineTags(metaTags, tagsOf(spec, bindings, wrappers));
      const viewport = native ? viewportOf(spec, bindings, wrappers) : undefined;
      return {
        id: storyId(metaId ?? title, name),
        title,
        ...(metaId === undefined ? {} : { metaId }),
        // An empty name falls through, as the loader's does, so the tree and the trial name a story alike.
        name:
          stringOf(prop(spec, 'name', bindings, wrappers), bindings) ||
          stringOf(prop(spec, 'storyName', bindings, wrappers), bindings) ||
          storyNameFromExport(name),
        exportName: name,
        file,
        ...(doc === undefined ? {} : { description: doc }),
        ...(metaDoc === undefined ? {} : { componentDescription: metaDoc }),
        ...(componentName === undefined ? {} : { componentName }),
        ...(isolate === undefined ? {} : { isolate }),
        ...(viewport === undefined ? {} : { viewport }),
        ...(tags === undefined ? {} : { tags }),
      };
    });
}

/**
 * `exported` without `__namedExportsOrder`, sorted by it as Storybook sorts a file's stories when it is an array of
 * strings. A name it leaves out keeps its source order after those it lists.
 */
function inNamedExportsOrder<E extends { name: string; node: t.Node | undefined }>(exported: readonly E[], bindings: Bindings): E[] {
  const order = exported.find((e) => e.name === '__namedExportsOrder');
  const rest = exported.filter((e) => e !== order);
  const names = stringsOf(valueOf(order?.node, bindings), bindings);
  if (!names || names.some((n) => n === undefined)) return rest;
  const rank = new Map(names.map((n, i) => [n, i]));
  return rest
    .map((e, i) => ({ e, key: rank.get(e.name) ?? names.length + i }))
    .sort((a, b) => a.key - b.key)
    .map(({ e }) => e);
}

/** The CSF2 annotations set after a story is declared, `Primary.storyName = '…'`, by the binding they are set on. */
function assignedProps(program: t.Program): Map<string, t.ObjectProperty[]> {
  const out = new Map<string, t.ObjectProperty[]>();
  for (const stmt of program.body) {
    const e = stmt.type === 'ExpressionStatement' ? stmt.expression : undefined;
    if (e?.type !== 'AssignmentExpression' || e.operator !== '=' || e.left.type !== 'MemberExpression') continue;
    const { object, property, computed } = e.left;
    const name = computed ? stringLiteral(property) : property.type === 'Identifier' ? property.name : undefined;
    if (object.type !== 'Identifier' || name === undefined) continue;
    const props = out.get(object.name) ?? [];
    const key: t.Identifier = { type: 'Identifier', name };
    props.push({ type: 'ObjectProperty', key, value: e.right, computed: false, shorthand: false } as t.ObjectProperty);
    out.set(object.name, props);
  }
  return out;
}

/** `spec` with `props` set over it, the last of them winning, as the assignments leave the story at runtime. */
function withAssigned(spec: t.ObjectExpression | null, props: readonly t.ObjectProperty[] | undefined): t.ObjectExpression | null {
  if (!props) return spec;
  return { type: 'ObjectExpression', properties: [...(spec?.properties ?? []), ...props] } as unknown as t.ObjectExpression;
}

/**
 * The reason `obj` isolates its story: `isolate` on a native meta or story, `parameters.forge.isolate` in CSF.
 * `undefined` there sets none.
 * It must be a string literal, inline or in a top-level `const`, because the shell reads it without importing the module.
 */
function isolateOf(obj: t.ObjectExpression | null, bindings: Bindings, wrappers: Wrappers, exportName: string): string | undefined {
  const parameters = objectOf(prop(obj, 'parameters', bindings, wrappers), bindings, wrappers);
  const forge = objectOf(prop(parameters, 'forge', bindings, wrappers), bindings, wrappers);
  const value = prop(obj, 'isolate', bindings, wrappers) ?? prop(forge, 'isolate', bindings, wrappers);
  if (value === undefined || isUndefined(value, bindings)) return undefined;
  const literal = stringOf(value, bindings);
  if (literal === undefined) throw new Error(`${exportName}: isolate must be a string literal`);
  return literal;
}

/** A native story's `viewport`, when both sides are number literals. */
function viewportOf(obj: t.ObjectExpression | null, bindings: Bindings, wrappers: Wrappers): StoryViewport | undefined {
  const value = objectOf(prop(obj, 'viewport', bindings, wrappers), bindings, wrappers);
  const width = valueOf(prop(value, 'width', bindings, wrappers), bindings);
  const height = valueOf(prop(value, 'height', bindings, wrappers), bindings);
  return width?.type === 'NumericLiteral' && height?.type === 'NumericLiteral'
    ? { width: width.value, height: height.value }
    : undefined;
}

/** `obj`'s `tags`: the string literals of an array literal. */
function tagsOf(obj: t.ObjectExpression | null, bindings: Bindings, wrappers: Wrappers): string[] | undefined {
  return stringsOf(valueOf(prop(obj, 'tags', bindings, wrappers), bindings), bindings)?.flatMap((tag) => tag ?? []);
}

/** A story's tags as Storybook combines them: the meta's, then its own, where `!tag` at either level removes `tag`. */
function combineTags(meta: string[] | undefined, own: string[] | undefined): string[] | undefined {
  if (meta === undefined && own === undefined) return undefined;
  const out = new Set<string>();
  for (const tag of [...(meta ?? []), ...(own ?? [])]) {
    if (tag.startsWith('!')) out.delete(tag.slice(1));
    else out.add(tag);
  }
  return [...out];
}

/** `includeStories`/`excludeStories` as a predicate, when written as an array of strings or a regex literal. */
function storyFilter(obj: t.ObjectExpression | null, key: string, bindings: Bindings, wrappers: Wrappers): ((name: string) => boolean) | null {
  const value = valueOf(prop(obj, key, bindings, wrappers), bindings);
  if (value?.type === 'RegExpLiteral') {
    const re = new RegExp(value.pattern, value.flags.replace(/[gy]/g, ''));
    return (name) => re.test(name);
  }
  const names = stringsOf(value, bindings);
  if (names?.every((n) => n !== undefined)) {
    const set = new Set(names);
    return (name) => set.has(name);
  }
  return null;
}
