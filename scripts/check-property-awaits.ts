/**
 * fast-check's `assert` and `sample` answer promises, so a test that drops one passes before its property has run.
 * This fails on a call to one that is not awaited where it stands, and on an awaited one whose own function's
 * promise goes nowhere: a `forEach` callback, or a helper some caller in the file does not await. A function holding
 * one may not be exported, since its callers are out of sight here.
 *
 * Runs under tsx so it shares the root tsconfig's resolution, like its siblings.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { cli } from './lib/help.mjs';

export interface Offender {
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

const ASYNC_CALLS = new Set(['assert', 'sample', 'check', 'statistics', 'asyncModelRun', 'scheduledModelRun']);
/** Calls that wait for the promise of a function passed to them. */
const WAITING_CALLS = new Set(['it', 'test', 'beforeAll', 'beforeEach', 'afterAll', 'afterEach']);

/** The name a call chain starts from: `it` in `it.skipIf(x)(...)`. */
function rootName(callee: ts.Expression): string | undefined {
  let at: ts.Node = callee;
  for (;;) {
    if (ts.isIdentifier(at)) return at.text;
    if (ts.isPropertyAccessExpression(at) || ts.isCallExpression(at)) at = at.expression;
    else if (ts.isTaggedTemplateExpression(at)) at = at.tag;
    else return undefined;
  }
}

const isFcCall = (node: ts.Node, names: ReadonlySet<string>): node is ts.CallExpression =>
  ts.isCallExpression(node) &&
  ts.isPropertyAccessExpression(node.expression) &&
  ts.isIdentifier(node.expression.expression) &&
  node.expression.expression.text === 'fc' &&
  names.has(node.expression.name.text);

const PROPERTY = new Set(['property', 'asyncProperty']);

function enclosingFunction(node: ts.Node): ts.SignatureDeclaration | undefined {
  let at: ts.Node | undefined = node.parent;
  while (at && !ts.isFunctionLike(at)) at = at.parent;
  return at;
}

const isExported = (node: ts.Node): boolean =>
  ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

export function unawaitedProperties(path: string, source: string): Offender[] {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Offender[] = [];
  const report = (node: ts.Node, text: string): void => {
    out.push({ file: path, line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1, text });
  };

  /** Reports each call of `name` in the file whose promise is dropped. */
  const checkCallers = (name: string): void => {
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name) checkPromise(node, `${name}()`);
      ts.forEachChild(node, visit);
    };
    visit(file);
  };

  const checked = new Set<ts.Node>();
  const checkFunction = (fn: ts.SignatureDeclaration): void => {
    if (checked.has(fn)) return;
    checked.add(fn);
    const { parent } = fn;
    if (ts.isCallExpression(parent)) {
      if (WAITING_CALLS.has(rootName(parent.expression) ?? '') || isFcCall(parent, PROPERTY)) return;
      report(fn, `a callback of ${parent.expression.getText(file)}, which does not wait for it`);
      return;
    }
    // A function another returns is judged where its maker is passed or called.
    if (ts.isArrowFunction(parent) || ts.isReturnStatement(parent)) return;
    const named = ts.isVariableDeclaration(parent) ? parent : fn;
    const name = (named as ts.NamedDeclaration).name;
    if (!name || !ts.isIdentifier(name)) {
      report(fn, 'a function this check cannot follow; hold the property in the test itself');
      return;
    }
    const statement = ts.isVariableDeclaration(named) ? named.parent.parent : named;
    if (isExported(statement)) report(fn, `${name.text} is exported, so its callers cannot be checked`);
    checkCallers(name.text);
  };

  function checkPromise(call: ts.CallExpression, what: string): void {
    const returned = ts.isArrowFunction(call.parent) || ts.isReturnStatement(call.parent);
    if (!ts.isAwaitExpression(call.parent) && !returned) {
      report(call, `${what} is not awaited`);
      return;
    }
    const fn = enclosingFunction(call);
    if (fn) checkFunction(fn);
  }

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && node.moduleSpecifier.text === 'fast-check') {
      const clause = node.importClause;
      const bindings = clause?.namedBindings;
      const asFc = bindings && ts.isNamespaceImport(bindings) && bindings.name.text === 'fc';
      if (!asFc && clause?.phaseModifier !== ts.SyntaxKind.TypeKeyword) report(node, "fast-check is imported as something other than `* as fc`, which this check reads by name");
    }
    if (isFcCall(node, ASYNC_CALLS)) checkPromise(node, node.expression.getText(file));
    ts.forEachChild(node, visit);
  };
  visit(file);
  return out;
}

if (process.argv[1]?.endsWith('check-property-awaits.ts')) {
  cli(import.meta.url, {
    summary: 'Fails on a fast-check assert or sample whose promise is dropped: its test passes before the property has run. Await it, in a function its own caller awaits.',
  });
  const root = join(import.meta.dirname, '..');
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.ts', '*.tsx'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
    .split('\n')
    .filter((p) => p !== '' && !p.endsWith('.d.ts') && existsSync(join(root, p)));
  let read = 0;
  const bad = files.flatMap((p) => {
    const source = readFileSync(join(root, p), 'utf8');
    if (!source.includes('fast-check')) return [];
    read += 1;
    return unawaitedProperties(p, source);
  });
  for (const o of bad) console.error(`${o.file}:${o.line}  ${o.text}`);
  console.log(`${read} files using fast-check, ${bad.length} dropped promise(s)`);
  if (read === 0) console.error('no file using fast-check was found, so nothing was checked');
  process.exit(bad.length === 0 && read > 0 ? 0 : 1);
}
