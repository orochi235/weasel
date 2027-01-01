/**
 * What a scene remembers of one recorded op between its replays: whether the last was skipped (`staleReplay.ts`), and
 * which nodes or layers it adds, removes, or edits (`nodeLineage.ts`). The op and its inverse share one, and the history carries it
 * into the other half of a coalesced entry and through a save.
 */
import type { ReplayMemory } from '@weasel-js/history';
import { getOwn, isPlainObject } from '@weasel-js/registry';
import { NODE_FN_FIELDS } from '../nodeFields/nodeFnFields';
import type { NodeLineage, Noted, OtherNodes } from '../hierarchy/nodeLineage';
import { roleOf, subjectOf, takenBy, type OpRole } from './opRoles';

/** What a saved op remembers. `others` lists the nodes or layers it is of whose ids another, or none, held by
 *  then. */
interface SavedMemory {
  readonly skipped?: 'apply' | 'revert';
  readonly others?: OtherNodes;
}

/** `saved` as {@link SavedMemory}, less whatever of it is malformed. */
function savedMemory(saved: unknown): SavedMemory {
  if (!isPlainObject(saved)) return {};
  const { skipped, others } = saved;
  const isOther = (o: unknown): boolean => Array.isArray(o) && typeof o[0] === 'string' && typeof o[1] === 'number';
  return {
    ...(skipped === 'apply' || skipped === 'revert' ? { skipped } : {}),
    ...(Array.isArray(others) && others.every(isOther) ? { others: others as OtherNodes } : {}),
  };
}

/** What an op memory asks of its scene. */
export interface OpMemoryEnv {
  lineage: NodeLineage;
  layerLineage: NodeLineage;
}

/** Tell the lineages of a `kind` op nobody recorded. `held` answers the ids the history still names. */
export function noteUnrecorded(
  env: OpMemoryEnv, kind: string, payload: unknown, held: (of: 'node' | 'layer') => ReadonlySet<string>,
): void {
  const role = roleOf(kind);
  const { of } = role;
  if (of === null || role.does === 'edit') return;
  const lineage = of === 'node' ? env.lineage : env.layerLineage;
  if (role.does === 'add') lineage.unrecorded();
  else lineage.unrecorded(takenBy(role, payload), () => held(of));
}

const NOTHING: SavedMemory = {};

const parentId = (value: unknown): boolean => value === null || typeof value === 'string';
const ids = (value: unknown): value is string[] => Array.isArray(value) && value.every((id) => typeof id === 'string');
const fnKey = (value: unknown): boolean => value === undefined || value === null || typeof value === 'string';

function nodeRecord(value: unknown): value is Record<string, unknown> & { id: string } {
  return isPlainObject(value) && typeof value.id === 'string' && typeof value.layer === 'string'
    && (value.kind === 'group' || value.kind === 'mark') && parentId(value.parent)
    && (value.dependsOn === undefined || value.dependsOn === 'children' || ids(value.dependsOn));
}

function removalRecord(value: unknown): boolean {
  if (!isPlainObject(value) || !Array.isArray(value.nodes) || !value.nodes.every(nodeRecord)) return false;
  if (!value.nodes.every((node) => node.children === undefined || ids(node.children))) return false;
  const removed = new Set(value.nodes.map(({ id }) => id));
  const namesRemoved = (id: unknown): boolean => typeof id === 'string' && removed.has(id);
  return Array.isArray(value.detached) && value.detached.every((entry) => isPlainObject(entry)
    && namesRemoved(entry.id) && parentId(entry.parent) && Number.isFinite(entry.index))
    && (value.dependedBy === undefined || ids(value.dependedBy))
    && (value.fnKeys === undefined || (Array.isArray(value.fnKeys) && value.fnKeys.every((entry) =>
      isPlainObject(entry) && namesRemoved(entry.id) && Object.values(entry).every(fnKey))));
}

/** Validate the node records an add or removal will read during replay. */
export function validNodeOpPayload(kind: string, payload: unknown): boolean {
  if (kind === 'kit:add') return nodeRecord(payload) && typeof payload.index === 'number' && !Number.isNaN(payload.index)
    && NODE_FN_FIELDS.every(({ opKey }) => fnKey(getOwn(payload, opKey)));
  if (kind === 'kit:remove') return removalRecord(payload);
  return true;
}

export class OpMemory implements ReplayMemory {
  /** The way the op's last replay ran, forward or not, when that one was skipped. */
  skipped: boolean | undefined = undefined;
  /** Of an add or an edit: the node or layer it made or edits. */
  on: Noted = undefined;
  /** Of a removal: the nodes or layer it took, in its snapshot's order. */
  taken: readonly Noted[] | undefined = undefined;
  readonly role: OpRole;

  constructor(private readonly env: OpMemoryEnv, kind: string, readonly payload: unknown) {
    this.role = roleOf(kind);
  }

  get kind(): string { return this.role.kind; }

  /** What tells the op's node or layer from another given its id. */
  private lineageOf(role: OpRole): NodeLineage {
    return role.of === 'node' ? this.env.lineage : this.env.layerLineage;
  }

  /** The op is about to run `forward`. */
  running(forward: boolean): void {
    const { role } = this;
    // A redo takes the nodes it took before: one that would take others is skipped.
    if (role.does === 'remove') {
      if (forward) this.taken ??= this.lineageOf(role).taking(takenBy(role, this.payload));
    } else if (role.does === 'add' && !forward) {
      this.lineageOf(role).unmaking(subjectOf(role, this.payload)!);
    }
  }

  /** The op has run `forward`. */
  ran(forward: boolean): void {
    const { role } = this;
    if (role.does === 'edit') {
      if (this.on === undefined) this.on = this.lineageOf(role).edited(subjectOf(role, this.payload)!);
    } else if (role.does === 'add') {
      if (forward) this.on = this.lineageOf(role).made(subjectOf(role, this.payload)!, this.on);
    } else if (role.does === 'remove' && !forward) {
      this.taken = this.lineageOf(role).returned(takenBy(role, this.payload), this.taken);
    }
  }

  continues(earlier: ReplayMemory): boolean {
    const { role, on } = this;
    return !(earlier instanceof OpMemory) || on === earlier.on || earlier.on === undefined || on === undefined
      || !this.lineageOf(role).differs(earlier.on, on);
  }

  save(): SavedMemory | undefined {
    const { skipped, role } = this;
    const others = role.of !== null && this.lineageOf(role).mixed() ? this.others(role) : undefined;
    if (skipped === undefined && others === undefined) return undefined;
    return { ...(skipped === undefined ? {} : { skipped: skipped ? 'apply' : 'revert' }), ...(others ? { others } : {}) };
  }

  load(saved: unknown): void {
    const { skipped, others } = saved === undefined ? NOTHING : savedMemory(saved);
    this.skipped = skipped === undefined ? undefined : skipped === 'apply';
    const { role, payload } = this;
    if (role.of === null) return;
    const adoption = this.lineageOf(role).adoption();
    if (role.does === 'remove') {
      this.taken = takenBy(role, payload).map(({ id }) => adoption.node(id, others));
      return;
    }
    const id = subjectOf(role, payload);
    if (id !== undefined) this.on = adoption.node(id, others);
  }

  pass(next: ReplayMemory): void {
    if (next instanceof OpMemory) next.skipped = this.skipped;
  }

  /** The nodes or layers this op notes whose ids now name another or none. */
  private others(role: OpRole): OtherNodes | undefined {
    const { payload, taken, on } = this;
    const lineage = this.lineageOf(role);
    const out: [string, number][] = [];
    const list = (id: string | undefined, noted: Noted): void => {
      if (id === undefined || noted === undefined) return;
      const live = lineage.live(id);
      // While the id is vacant every node that held it is listed, or a reopened history would take them all for one.
      if (live === undefined || lineage.differs(noted, live)) out.push([id, lineage.numberOf(noted)]);
    };
    if (role.does === 'remove') takenBy(role, payload).forEach(({ id }, i) => list(id, taken?.[i]));
    else list(subjectOf(role, payload), on);
    return out.length > 0 ? out : undefined;
  }
}
