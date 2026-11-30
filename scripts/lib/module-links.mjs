/**
 * What one module links to, by name, for tracing a test's dependencies to the modules that define what
 * it imports (`scripts/lib/test-deps.mjs`). Read by parsing with oxc, as `imports.mjs` does.
 */
import { parseSync } from 'oxc-parser';

/** Bumped when the shape below changes, so a cache written by an older version reads as empty. */
export const LINKS_VERSION = 3;

const langOf = (file) => {
  const m = /\.[cm]?([jt])s(x?)$/.exec(file);
  return m ? `${m[1]}s${m[2]}` : 'js';
};

const literal = (text) => {
  const m = /^(['"])(.*)\1$/s.exec(text) ?? /^`([^`]*)`$/.exec(text);
  if (m === null) return null;
  const value = m[m.length - 1];
  return m[0][0] === '`' && value.includes('${') ? null : value;
};

const stringOf = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
  return null;
};

const walk = (node, visit) => {
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (node === null || typeof node !== 'object') return;
  visit(node);
  for (const key in node) if (key !== 'parent') walk(node[key], visit);
};

const isMetaGlob = (callee) =>
  callee.type === 'MemberExpression' && !callee.computed && callee.property.name === 'glob' &&
  callee.object.type === 'MetaProperty' && callee.object.meta.name === 'import';

/** `import.meta.glob` patterns and `require('…')` specifiers; `opaque` when either has an argument no literal gives. */
const calls = (program, source) => {
  const out = { globs: [], requires: [], opaque: false };
  if (!/import\.meta\.glob|\brequire\s*\(/.test(source)) return out;
  walk(program, (node) => {
    if (node.type !== 'CallExpression') return;
    if (isMetaGlob(node.callee)) {
      const arg = node.arguments[0];
      const all = arg?.type === 'ArrayExpression' ? arg.elements.map(stringOf) : [stringOf(arg)];
      if (all.includes(null)) out.opaque = true;
      else out.globs.push(...all);
    } else if (node.callee.type === 'Identifier' && node.callee.name === 'require' && node.arguments.length > 0) {
      const value = stringOf(node.arguments[0]);
      if (value === null) out.opaque = true;
      else out.requires.push(value);
    }
  });
  return out;
};

/** Nodes holding only types, which a namespace's run-time reads never sit inside. */
const TYPE_ONLY = new Set([
  'TSTypeAnnotation', 'TSTypeReference', 'TSTypeQuery', 'TSQualifiedName', 'TSTypeAliasDeclaration', 'TSInterfaceDeclaration',
  'TSTypeParameterDeclaration', 'TSTypeParameterInstantiation', 'TSImportType', 'ImportDeclaration',
]);

/**
 * For each namespace import's local name, the members the module reads off it (`ns.insert`,
 * `ns['insert']`), or `'*'` once it uses the namespace any other way: passes it, spreads it, or reads a
 * computed member.
 */
const memberReads = (program, locals) => {
  const out = new Map([...locals].map((l) => [l, new Set()]));
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (node === null || typeof node !== 'object' || TYPE_ONLY.has(node.type)) return;
    if (node.type === 'MemberExpression' && node.object.type === 'Identifier' && locals.has(node.object.name)) {
      const read = out.get(node.object.name);
      const name = !node.computed ? node.property.name : stringOf(node.property);
      if (read !== '*' && name) read.add(name);
      else out.set(node.object.name, '*');
      if (node.computed) visit(node.property);
      return;
    }
    if (node.type === 'Identifier' && locals.has(node.name)) {
      out.set(node.name, '*');
      return;
    }
    for (const key in node) if (key !== 'parent') visit(node[key]);
  };
  visit(program);
  return [...out].map(([local, read]) => [local, read === '*' ? '*' : [...read]]);
};

/**
 * One module's links:
 * - `imports`: what its body loads, as `[specifier, names]`. A namespace import names the members the
 *   module reads off it (`ops.insert` names `insert`), or `'*'` when it uses the namespace any other way;
 *   a bare `import '…'`, a literal `import()` or a `require()` is `'*'` too. A name marked `type` loads
 *   nothing and is left out, as is an import whose every name is (`import { type A } from` loads the
 *   module only for its side effects, which name-level tracing leaves to a side-effect import).
 * - `exports`: each name it exports, mapped to `null` when it defines it, or to `[specifier, name]` when it
 *   passes on another module's (`'*'` for `export * as ns`).
 * - `stars`: the specifiers of its `export * from`.
 * - `globs`: its literal `import.meta.glob` patterns; `opaque`, whether it loads something no literal names.
 */
export const moduleLinks = (source, file) => {
  const result = parseSync(file, source, { lang: langOf(file), sourceType: 'module' });
  if (result.errors.length > 0) throw new Error(`${file}: ${result.errors[0].message}`);
  const { staticImports, staticExports, dynamicImports } = result.module;
  const imports = [];
  const namespaces = new Map();
  for (const { start, moduleRequest, entries } of staticImports) {
    const spec = moduleRequest.value;
    const live = entries.filter((e) => !e.isType);
    if (entries.length === 0 && !/^import\s+type\b/.test(source.slice(start, start + 20))) imports.push([spec, '*']);
    for (const e of live) {
      if (e.importName.kind === 'NamespaceObject') namespaces.set(e.localName.value, spec);
      else imports.push([spec, [e.importName.kind === 'Default' ? 'default' : e.importName.name]]);
    }
  }
  if (namespaces.size > 0) {
    for (const [local, names] of memberReads(result.program, new Set(namespaces.keys()))) imports.push([namespaces.get(local), names]);
  }
  const exports = {};
  const stars = [];
  for (const { entries } of staticExports) {
    for (const e of entries) {
      const name = e.exportName.kind === 'Default' ? 'default' : e.exportName.name;
      const from = e.moduleRequest?.value;
      if (e.importName.kind === 'AllButDefault') stars.push(from);
      else if (!from || e.isType) exports[name] = null;
      else exports[name] = [from, e.importName.kind === 'All' ? '*' : e.importName.kind === 'Default' ? 'default' : e.importName.name];
    }
  }
  const { globs, requires, opaque: opaqueCall } = calls(result.program, source);
  let opaque = opaqueCall;
  for (const { moduleRequest } of dynamicImports) {
    const value = literal(source.slice(moduleRequest.start, moduleRequest.end));
    if (value === null) opaque = true;
    else imports.push([value, '*']);
  }
  for (const spec of requires) imports.push([spec, '*']);
  return { imports, exports, stars, globs, opaque };
};
