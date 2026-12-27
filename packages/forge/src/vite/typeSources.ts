import type ts from 'typescript';

const IN_PACKAGES = /[\\/]node_modules[\\/]/;

/**
 * What the walk is after. `type`: everything the type of the node depends on. `props`: only what a component's props do,
 * so a function counts by its parameters and a class by its `props`, never by what either renders.
 */
type Part = 'type' | 'props';

/** Collects the files that the types a component's props are written with depend on. */
export interface TypeSources {
  files: ReadonlySet<string>;
  /** Follows `declaration`, of a prop, a parameter, or a type, through every name its type is written with. */
  follow(declaration: ts.Node): void;
  /** Follows the props of the component `node` declares or names. */
  followComponent(node: ts.Node): void;
}

/**
 * Follows types as they are written, since a resolved one forgets the names it was computed from: `keyof typeof sizes`
 * leaves only literals. Each name is followed through its imports to its declarations, and on into those, stopping at
 * a dependency's own files.
 */
export function createTypeSources(tsm: typeof ts, checker: ts.TypeChecker): TypeSources {
  const files = new Set<string>();
  const walked: Record<Part, Set<ts.Node>> = { type: new Set(), props: new Set() };

  const enter = (node: ts.Node, part: Part): void => {
    const file = node.getSourceFile().fileName;
    if (IN_PACKAGES.test(file)) return;
    files.add(file);
    walk(node, part);
  };

  /** The declared symbol an import or re-export stands for, recording each module passed on the way. */
  const unaliased = (symbol: ts.Symbol): ts.Symbol | undefined => {
    let at: ts.Symbol | undefined = symbol;
    while (at && at.flags & tsm.SymbolFlags.Alias) {
      for (const declaration of at.getDeclarations() ?? []) {
        record(declaration);
        const specifier = moduleSpecifierOf(tsm, declaration);
        for (const module of (specifier && checker.getSymbolAtLocation(specifier)?.getDeclarations()) ?? []) record(module);
      }
      at = checker.getImmediateAliasedSymbol(at);
    }
    return at;
  };
  const record = (node: ts.Node) => {
    const file = node.getSourceFile().fileName;
    if (!IN_PACKAGES.test(file)) files.add(file);
  };

  /** `qualifies` when the name only leads to a member (`ns.Tone`), which is followed by itself. */
  const followSymbol = (symbol: ts.Symbol | undefined, part: Part, qualifies = false): void => {
    const target = symbol && unaliased(symbol);
    for (const declaration of target?.getDeclarations() ?? []) {
      if (!tsm.isSourceFile(declaration) && !tsm.isModuleDeclaration(declaration)) {
        enter(declaration, part);
        continue;
      }
      record(declaration);
      if (qualifies || IN_PACKAGES.test(declaration.getSourceFile().fileName) || walked[part].has(declaration)) continue;
      walked[part].add(declaration);
      for (const exported of checker.getExportsOfModule(target!)) followSymbol(exported, part);
    }
  };

  const each = (nodes: readonly (ts.Node | undefined)[], part: Part) => {
    for (const node of nodes) if (node) walk(node, part);
  };

  const walkFunction = (node: ts.SignatureDeclaration, part: Part): void => {
    if (part === 'props') return each(node.parameters, 'type');
    each([...(node.typeParameters ?? []), ...node.parameters, node.type], 'type');
    const body = tsm.isFunctionLike(node) && 'body' in node ? (node.body as ts.ConciseBody | undefined) : undefined;
    if (!node.type && body) each(returnedBy(tsm, body), 'type');
  };

  const walkComponentClass = (node: ts.ClassLikeDeclaration): void => {
    each(node.heritageClauses ?? [], 'props');
    const holdsProps = (member: ts.ClassElement) =>
      tsm.isConstructorDeclaration(member) || (member.name && tsm.isIdentifier(member.name) && member.name.text === 'props');
    each(node.members.filter(holdsProps), 'props');
  };

  const walk = (node: ts.Node, wanted: Part): void => {
    // An annotation gives the props whole. `Base<Props>` is no annotation, though TypeScript counts it as a type node.
    const part = tsm.isTypeNode(node) && !tsm.isExpressionWithTypeArguments(node) ? 'type' : wanted;
    if (walked[part].has(node)) return;
    walked[part].add(node);
    // An element's type is the same whatever it renders.
    if (tsm.isJsxElement(node) || tsm.isJsxSelfClosingElement(node) || tsm.isJsxFragment(node) || tsm.isDecorator(node)) return;
    if (tsm.isIdentifier(node)) return followSymbol(checker.getSymbolAtLocation(node), part, qualifies(tsm, node));
    if (tsm.isShorthandPropertyAssignment(node)) return followSymbol(checker.getShorthandAssignmentValueSymbol(node), part);
    if (tsm.isImportTypeNode(node)) {
      const module = tsm.isLiteralTypeNode(node.argument) ? checker.getSymbolAtLocation(node.argument.literal) : undefined;
      followSymbol(module, part, node.qualifier !== undefined);
      return each([node.qualifier, ...(node.typeArguments ?? [])], part);
    }
    if (tsm.isFunctionLike(node)) return walkFunction(node, part);
    if (part === 'props' && tsm.isClassLike(node)) return walkComponentClass(node);
    if (tsm.isConditionalExpression(node)) return each([node.whenTrue, node.whenFalse], part);
    if ((tsm.isAsExpression(node) || tsm.isTypeAssertionExpression(node)) && !tsm.isConstTypeReference(node.type)) {
      return walk(node.type, part);
    }
    if (tsm.isBindingElement(node)) return each([node.initializer, bindingRoot(tsm, node)], part);
    if (tsm.isVariableDeclaration(node) || tsm.isParameter(node) || tsm.isPropertyDeclaration(node)) {
      const computed = tsm.isPropertyDeclaration(node) && tsm.isComputedPropertyName(node.name) ? node.name : undefined;
      return each([computed, node.type ?? tsm.getJSDocType(node) ?? node.initializer], part);
    }
    tsm.forEachChild(node, (child) => walk(child, part));
  };

  return { files, follow: (declaration) => enter(declaration, 'type'), followComponent: (node) => enter(node, 'props') };
}

/** The module an import or a re-export takes its names from. */
function moduleSpecifierOf(tsm: typeof ts, declaration: ts.Node): ts.Expression | undefined {
  let node: ts.Node | undefined = declaration;
  while (node && !tsm.isImportDeclaration(node) && !tsm.isExportDeclaration(node)) node = node.parent;
  return node?.moduleSpecifier;
}

/** Whether `id` is only the way to a member: `a` in `a.b`, and `b` in `a.b.c`. */
function qualifies(tsm: typeof ts, id: ts.Identifier): boolean {
  let at: ts.Node = id;
  for (;;) {
    const { parent } = at;
    if (tsm.isQualifiedName(parent)) {
      if (parent.left === at) return true;
    } else if (tsm.isPropertyAccessExpression(parent)) {
      if (parent.expression === at) return true;
    } else return false;
    at = parent;
  }
}

/** The variable or parameter whose value the pattern `element` is in takes apart. */
function bindingRoot(tsm: typeof ts, element: ts.BindingElement): ts.Node {
  let at: ts.Node = element;
  while (tsm.isBindingElement(at)) at = at.parent.parent;
  return at;
}

/** Each expression a function's `body` returns, its nested functions' left out. */
function returnedBy(tsm: typeof ts, body: ts.ConciseBody): ts.Expression[] {
  if (!tsm.isBlock(body)) return [body];
  const returned: ts.Expression[] = [];
  const visit = (node: ts.Node): void => {
    if (tsm.isReturnStatement(node)) returned.push(...(node.expression ? [node.expression] : []));
    else if (!tsm.isFunctionLike(node) && !tsm.isClassLike(node)) tsm.forEachChild(node, visit);
  };
  visit(body);
  return returned;
}
