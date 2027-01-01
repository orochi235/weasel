/** The node and layer ids a history's ops name: those an undo or redo can bring back, and those its ops note. */
import { revertName } from '../ops/opTable';
import { roleOf, subjectOf, takenBy } from './opRoles';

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

const REVERT = revertName('');

/** The ids of the nodes, or the layers, each of `ops` adds, removes, or edits. */
export function* idsNotedBy(
  ops: Iterable<{ readonly name?: string; readonly args?: unknown }>, of: 'node' | 'layer',
): Generator<string, void, undefined> {
  for (const { name, args } of ops) {
    if (name === undefined || args === null || typeof args !== 'object') continue;
    const role = roleOf(name.startsWith(REVERT) ? name.slice(REVERT.length) : name);
    if (role.of !== of) continue;
    if (role.does === 'remove') {
      for (const { id } of takenBy(role, args)) yield id;
      continue;
    }
    const id = subjectOf(role, args);
    if (id !== undefined) yield id;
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
