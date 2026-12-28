import MagicString, { type SourceMap } from 'magic-string';
import type { Program } from 'oxc-parser';
// Relative, and so bundled in, as in catalog.ts: `refFor` is not exported from @weasel-js/icons.
import { refFor } from '../../icons/src/names.ts';
import { annotationAt } from './collect.ts';
import { literalArg, nameOf, readGens, takesIcon, type Node } from './gens.ts';
import { jsString } from './literal.ts';
import { unshadowedUses } from './scope.ts';
import { unwrapped } from './scopeNodes.ts';
import { walk } from './walk.ts';

export interface RewriteResult {
  readonly code: string;
  readonly map: SourceMap;
  /** Calls whose argument is not a string literal naming an icon, left as calls. */
  readonly dynamic: number;
}

/** Each expression that is the whole of a statement, less the wrappers around it. */
function statementExpressions(program: Program): Set<unknown> {
  const out = new Set<unknown>();
  walk(program, {
    ExpressionStatement(node) {
      const inner = unwrapped<{ readonly type: string }>(node.expression) as Node;
      out.add(inner.type === 'ChainExpression' ? unwrapped(inner.expression as Node) : inner);
    },
  });
  return out;
}

/**
 * Rewrite each `icon('x')` imported from a generated icons.gen into an annotated, qualified literal.
 * A module that does not parse is left alone, and `warn` hears why. `source` is what {@link readGens} made of `code`.
 */
export function rewriteIconCalls(
  code: string,
  id: string,
  namespaceOf: (specifier: string) => string | undefined,
  warn?: (message: string) => void,
  source = readGens(code, id),
): RewriteResult | null {
  if (!source) return null;
  if ('error' in source) {
    warn?.(`${id}: icon() calls left unrewritten, the module did not parse: ${source.error}`);
    return null;
  }
  const { parsed, uses } = source;
  const locals = new Map<string, string>();
  const unfollowed = (form: string) => {
    // A virtual module is some plugin's, such as the commonjs plugin's proxies, which re-export every module they stand for.
    if (id.startsWith('\0')) return;
    warn?.(`${id}: a ${form} of icon from an icons.gen module is not followed, so its calls are not rewritten and their glyphs can miss a trimmed build`);
  };
  // The form decides whether calls are reached, whatever the namespace: one that takes `icon` out of reach warns either way.
  for (const use of uses) {
    if (use.probe) continue;
    if (!use.node) {
      if (use.unfollowed) unfollowed(use.unfollowed);
      continue;
    }
    const namespace = namespaceOf(use.spec);
    let lost = false;
    for (const spec of use.node.specifiers) {
      if (spec.type === 'ImportNamespaceSpecifier') unfollowed('namespace import');
      if (spec.type === 'ImportDefaultSpecifier') unfollowed('default import');
      if (!takesIcon(spec)) continue;
      if (namespace) locals.set(spec.local.name, namespace);
      else lost = true;
    }
    if (lost) {
      warn?.(`${id}: icon is imported from '${use.spec}', which names no icons.gen module this build can read a namespace from, so its calls are not rewritten`);
    }
  }
  for (const node of parsed.program.body) {
    const local =
      node.type === 'ExportNamedDeclaration' && !node.source && node.exportKind !== 'type'
        ? node.specifiers.some((e) => e.exportKind !== 'type' && locals.has(nameOf(e.local) ?? ''))
        : node.type === 'ExportDefaultDeclaration' && node.declaration.type === 'Identifier' && locals.has(node.declaration.name);
    if (local) unfollowed('re-export');
  }
  if (locals.size === 0) return null;
  const s = new MagicString(code);
  const statements = statementExpressions(parsed.program);
  let dynamic = 0;
  let others = 0;
  unshadowedUses(parsed.program, new Set(locals.keys()), (node, callee) => {
    const name = literalArg(node.arguments as Node[]);
    const ref = name === undefined ? undefined : refFor(locals.get(callee)!, name);
    if (ref === undefined) {
      dynamic++;
      return;
    }
    const start = node.start as number;
    const literal = annotationAt(code, start) + jsString(ref);
    // A string alone in a statement can be a directive, and one in parentheses would join a line before it that has no semicolon.
    const separator = /[\p{ID_Continue}$\u200c\u200d]$/u.test(code.slice(Math.max(0, start - 2), start)) ? ' ' : '';
    s.overwrite(start, node.end as number, statements.has(node) ? `${separator}void ${literal}` : literal);
  }, () => others++);
  if (others > 0) {
    warn?.(`${id}: icon from an icons.gen module is used other than as a direct call in ${others} place(s), which are not rewritten, so their glyphs can miss a trimmed build`);
  }
  return { code: s.toString(), map: s.generateMap({ source: id, hires: true }), dynamic };
}
