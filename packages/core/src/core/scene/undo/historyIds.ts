/** The node ids a history's ops add or remove: ones an undo or redo can bring back. */
import { revertName } from '../ops/opTable';

const ADDS = new Set(['kit:add', revertName('kit:add')]);
const REMOVES = new Set(['kit:remove', revertName('kit:remove')]);

/** The node ids each of `ops`, live or saved, adds or removes. */
export function* idsNamedBy(ops: Iterable<{ readonly name?: string; readonly args?: unknown }>): Generator<string, void, undefined> {
  for (const { name, args: read } of ops) {
    if (name === undefined || read === null || typeof read !== 'object') continue;
    const args = read as { id?: unknown; nodes?: unknown };
    if (ADDS.has(name) && typeof args.id === 'string') yield args.id;
    if (!REMOVES.has(name) || !Array.isArray(args.nodes)) continue;
    for (const n of args.nodes as unknown[]) {
      const id = n !== null && typeof n === 'object' ? (n as { id?: unknown }).id : undefined;
      if (typeof id === 'string') yield id;
    }
  }
}

interface NodeReferences {
  readonly id?: unknown;
  readonly parent?: unknown;
  readonly dependsOn?: unknown;
  readonly fromParent?: unknown;
  readonly toParent?: unknown;
  readonly from?: unknown;
  readonly to?: unknown;
  readonly nodes?: readonly NodeReferences[];
  readonly detached?: readonly NodeReferences[];
  readonly dependedBy?: unknown;
}

function visitId(id: unknown, visit: (id: string) => void): void {
  if (typeof id === 'string') visit(id);
}

function visitDependencies(ids: unknown, visit: (id: string) => void): void {
  if (Array.isArray(ids)) for (const id of ids) visitId(id, visit);
}

/** Visit the scene node references a recorded kit op needs for undo and redo. */
export function visitHistoryNodeIds(
  op: { readonly name?: string; readonly args?: unknown }, visit: (id: string) => void,
): void {
  const { name, args: read } = op;
  if (!name || read === null || typeof read !== 'object') return;
  if (!name.startsWith('kit:') && !name.startsWith(revertName('kit:'))) return;
  const args = read as NodeReferences;
  visitId(args.id, visit);
  if (ADDS.has(name)) {
    visitId(args.parent, visit);
    visitDependencies(args.dependsOn, visit);
  } else if (REMOVES.has(name)) {
    for (const node of args.nodes ?? []) {
      visitId(node.id, visit);
      visitId(node.parent, visit);
      visitDependencies(node.dependsOn, visit);
    }
    for (const node of args.detached ?? []) {
      visitId(node.id, visit);
      visitId(node.parent, visit);
    }
    visitDependencies(args.dependedBy, visit);
  } else if (name === 'kit:move' || name === revertName('kit:move')) {
    visitId(args.fromParent, visit);
    visitId(args.toParent, visit);
  } else if (name === 'kit:setDependsOn' || name === revertName('kit:setDependsOn')) {
    visitDependencies(args.from, visit);
    visitDependencies(args.to, visit);
  }
}
