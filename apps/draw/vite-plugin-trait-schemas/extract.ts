/**
 * ts-morph based extractor that reads the @weasel-js/core kit source and
 * produces a TraitSchemaIndex describing shape kinds, op factories, gestures,
 * and the SceneNode discriminated union. Actions are not among them: the
 * inspector lists the registered actions themselves, which carry their real
 * id, label and group. The source refs it emits
 * are repo-relative, like the rest of the inspector's citations.
 */
import { Project, Node, SyntaxKind, type SourceFile, type Type } from 'ts-morph';
import { readFileSync } from 'node:fs';
import { resolve, relative, sep, isAbsolute } from 'node:path';
import type {
  TraitSchemaIndex,
  SceneNodeSchema,
  PropertyDescriptor,
  SourceRef,
} from '../src/dev/traitSchemas.types.ts';
import { extractShapes, SHAPES_SOURCE } from './extract-shapes.ts';
import { extractOps, OPS_BARREL } from './extract-ops.ts';
import { extractGestures, GESTURE_SPEC_FILE } from './extract-gestures.ts';
import { extractNode, NODE_ENTRY } from './extract-node.ts';

const EXPORTS_INVENTORY = 'packages/core/exports.inventory.json';

/** The files the extractors start from, repo-relative; the program holds these and what they import. */
export const SCHEMA_ENTRIES: readonly string[] = [SHAPES_SOURCE, OPS_BARREL, GESTURE_SPEC_FILE, NODE_ENTRY];

export function extractTraitSchemas(repoRoot: string, entries: readonly string[] = SCHEMA_ENTRIES): {
  index: TraitSchemaIndex;
  files: ReadonlySet<string>;
} {
  // Not the root tsconfig's file list, every app and package: the same index from it took 3.4 GB of heap and 9-12 s
  // where the entries' imports take 0.5 GB and 2 s, in the vitest process serving this module (2026-12-14).
  const project = new Project({ tsConfigFilePath: resolve(repoRoot, 'tsconfig.json'), skipAddingFilesFromTsConfig: true });
  // The linked consumer config can redirect workspace packages to another checkout's declarations.
  const workspace = new Project({ tsConfigFilePath: resolve(repoRoot, 'tsconfig.base.json'), skipAddingFilesFromTsConfig: true });
  const paths = Object.fromEntries(Object.entries(workspace.getCompilerOptions().paths ?? {}).map(([name, targets]) =>
    [name, targets.map((path) => resolve(repoRoot, path))]));
  project.compilerOptions.set({ paths: { ...project.getCompilerOptions().paths, ...paths } });
  // An entry that cannot be read (renamed or removed mid-refactor) costs only the surfaces that need it: their
  // extractors find it missing inside `safe` below, and the rest of the index is still served.
  for (const rel of entries) safe(`entry ${rel}`, () => project.addSourceFileAtPath(resolve(repoRoot, rel)));
  safe('entry imports', () => project.resolveSourceFileDependencies());

  // Each surface is extracted on its own so a failure in one doesn't blow up
  // the others.
  const shapes = safe('shapes', () => extractShapes(project, repoRoot)) ?? {};
  const ops = safe('ops', () => extractOps(project, repoRoot)) ?? {};
  const gestures = safe('gestures', () => extractGestures(project, repoRoot)) ?? {};
  const node = safe('node', () => extractNode(project, repoRoot)) ?? FALLBACK_NODE;
  const exports = safe('exports', () =>
    JSON.parse(readFileSync(resolve(repoRoot, EXPORTS_INVENTORY), 'utf8')) as TraitSchemaIndex['exports']) ?? {};

  const files = new Set([...entries, EXPORTS_INVENTORY].map((path) => resolve(repoRoot, path)));
  for (const source of project.getSourceFiles()) {
    const file = resolve(source.getFilePath());
    const path = relative(repoRoot, file);
    const parts = path.split(sep);
    if (parts[0] !== '..' && !isAbsolute(path) && !parts.includes('node_modules')) files.add(file);
  }
  return { index: { shapes, ops, gestures, node, exports, extractedAt: Date.now() }, files };
}

function safe<T>(label: string, fn: () => T): T | null {
  try { return fn(); }
  catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // The plugin runs in dev only — log so the failure surfaces in the Vite
    // console without breaking the inspector.

    console.warn(`[trait-schemas] ${label} extractor failed: ${msg}`);
    return null;
  }
}

const FALLBACK_NODE: SceneNodeSchema = {
  kinds: [],
  variants: [],
  source: { file: 'packages/core/src/core/scene/types.ts', line: 1 },
};

// ----- shared helpers used by per-surface extractors --------------------

export function srcRef(node: Node, repoRoot: string): SourceRef {
  const sf = node.getSourceFile();
  return {
    file: relative(repoRoot, sf.getFilePath()).replace(/\\/g, '/'),
    line: sf.getLineAndColumnAtPos(node.getStart()).line,
  };
}

export function readJsDoc(node: Node): string | undefined {
  const ranges = node.getLeadingCommentRanges();
  if (!ranges || ranges.length === 0) return undefined;
  const text = ranges
    .map((r) => node.getSourceFile().getFullText().slice(r.getPos(), r.getEnd()))
    .join('\n');
  return stripJsDoc(text);
}

export function stripJsDoc(raw: string): string {
  return raw
    .replace(/^\s*\/\*\*?/, '')
    .replace(/\*\/\s*$/, '')
    .split('\n')
    .map((l) => l.replace(/^\s*\*\s?/, ''))
    .join('\n')
    .trim();
}

/** Render a TS type as a short string. Uses the type checker's text, falling
 *  back to the textual annotation when checker output is unbounded. */
export function typeText(node: Node): string {
  try {
    const t = node.getType().getText(node);
    if (t.length < 240) return t;
  } catch { /* fall through */ }
  if (node.getKind() === SyntaxKind.PropertySignature || node.getKind() === SyntaxKind.PropertyDeclaration) {
    const ta = (node as unknown as { getTypeNode?: () => Node | undefined }).getTypeNode?.();
    if (ta) return ta.getText();
  }
  return node.getText();
}

export function checkedProperties(type: Type, at: Node, useAnnotation = false): readonly PropertyDescriptor[] {
  return type.getProperties().map((symbol) => {
    const declaration = symbol.getDeclarations()[0];
    const annotation = useAnnotation && declaration &&
      (Node.isPropertySignature(declaration) || Node.isPropertyDeclaration(declaration))
      ? declaration.getTypeNode()?.getText() : undefined;
    const doc = declaration ? readJsDoc(declaration) : undefined;
    return {
      name: symbol.getName(),
      type: annotation ?? definedText(symbol.getTypeAtLocation(at), at),
      optional: symbol.isOptional(),
      ...(doc ? { doc } : {}),
    };
  });
}

/** Convert a TS interface or type-literal node into PropertyDescriptors. */
export function propertiesOfTypeNode(typeNode: Node): readonly PropertyDescriptor[] {
  const out: PropertyDescriptor[] = [];
  typeNode.forEachChild((child) => {
    if (child.getKind() !== SyntaxKind.PropertySignature) return;
    const ps = child as unknown as {
      getName: () => string;
      hasQuestionToken: () => boolean;
      getTypeNode: () => Node | undefined;
    };
    const typeNode2 = ps.getTypeNode();
    out.push({
      name: ps.getName(),
      type: typeNode2 ? typeNode2.getText() : 'unknown',
      optional: ps.hasQuestionToken(),
      doc: readJsDoc(child),
    });
  });
  return out;
}

export function sourceFileOrThrow(project: Project, path: string): SourceFile {
  const sf = project.getSourceFile(path);
  if (!sf) throw new Error(`source file not found in project: ${path}`);
  return sf;
}

/** A type's text without the `undefined` an optional property's type carries; `?` already says it. */
function definedText(type: Type, at: Node): string {
  if (!type.isUnion()) return type.getText(at);
  const kept = type.getUnionTypes().filter((t) => !t.isUndefined());
  return kept.length === type.getUnionTypes().length ? type.getText(at) : kept.map((t) => t.getText(at)).join(' | ');
}
