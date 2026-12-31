/**
 * What a scene remembers of one recorded op between its replays: whether the last was skipped (`staleReplay.ts`), and
 * which nodes it adds or removes (`nodeLineage.ts`). The op and its inverse share one, and the history carries it
 * into the other half of a coalesced entry and through a save.
 */
import type { ReplayMemory } from '@weasel-js/history';
import { getOwn, isPlainObject } from '@weasel-js/registry';
import { NODE_FN_FIELDS } from '../nodeFields/nodeFnFields';
import type { NodeLineage, Noted, OtherNodes } from '../hierarchy/nodeLineage';
import type { NodeId } from '@weasel-js/routing';

/** What a saved op remembers. `others` lists the nodes it adds or removes whose ids another node, or none, held by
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
  nodes: ReadonlyMap<NodeId, object>;
}

const NOTHING: SavedMemory = {};

const idOf = (add: unknown): NodeId => (add as { id: NodeId }).id;
const takenBy = (removal: unknown): readonly { id: NodeId }[] => (removal as { nodes: readonly { id: NodeId }[] }).nodes;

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
  /** Of a `kit:add`: the node it made. */
  made: Noted = undefined;
  /** Of a `kit:remove`: the nodes it took, in its snapshot's order. */
  taken: readonly Noted[] | undefined = undefined;

  constructor(private readonly env: OpMemoryEnv, readonly kind: string, readonly payload: unknown) {}

  /** The op is about to run `forward`. */
  running(forward: boolean): void {
    // A redo takes the nodes it took before: one that would take others is skipped.
    if (forward && this.kind === 'kit:remove') this.taken ??= this.env.lineage.taking(takenBy(this.payload));
  }

  /** The op has run `forward`. */
  ran(forward: boolean): void {
    if (forward) {
      if (this.kind === 'kit:add') this.made = this.env.lineage.made(idOf(this.payload), this.made);
    } else if (this.kind === 'kit:remove') {
      this.taken = this.env.lineage.returned(takenBy(this.payload), this.taken);
    }
  }

  save(): SavedMemory | undefined {
    const { skipped } = this;
    const mixed = this.env.lineage.mixed();
    if (skipped === undefined && !mixed) return undefined;
    const others = mixed ? this.others() : undefined;
    if (skipped === undefined && others === undefined) return undefined;
    return { ...(skipped === undefined ? {} : { skipped: skipped ? 'apply' : 'revert' }), ...(others ? { others } : {}) };
  }

  load(saved: unknown): void {
    const { skipped, others } = saved === undefined ? NOTHING : savedMemory(saved);
    this.skipped = skipped === undefined ? undefined : skipped === 'apply';
    if (this.kind === 'kit:add') this.made = this.env.lineage.adoption().node(idOf(this.payload), others);
    else if (this.kind === 'kit:remove') {
      const adoption = this.env.lineage.adoption();
      this.taken = takenBy(this.payload).map(({ id }) => adoption.node(id, others));
    }
  }

  pass(next: ReplayMemory): void {
    if (next instanceof OpMemory) next.skipped = this.skipped;
  }

  /** The nodes this op notes whose ids now name another node or none. */
  private others(): OtherNodes | undefined {
    const { kind, payload, env: { lineage, nodes } } = this;
    const out: [string, number][] = [];
    const list = (id: NodeId, noted: Noted): void => {
      const live = nodes.get(id);
      // While the id is vacant every node that held it is listed, or a reopened history would take them all for one.
      if (noted !== undefined && (live === undefined || lineage.differs(noted, live))) out.push([id, lineage.numberOf(noted)]);
    };
    if (kind === 'kit:add') list(idOf(payload), this.made);
    else if (kind === 'kit:remove') takenBy(payload).forEach(({ id }, i) => list(id, this.taken?.[i]));
    return out.length > 0 ? out : undefined;
  }
}
