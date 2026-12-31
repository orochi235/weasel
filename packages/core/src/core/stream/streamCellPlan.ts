import type { NodeId } from '@weasel-js/routing';

export interface StreamPlacement {
  readonly id: NodeId;
  readonly parent?: NodeId | null;
  readonly dependsOn?: readonly NodeId[] | 'children';
  readonly index?: number;
}

export interface StreamPayload<S> {
  readonly ids: Set<NodeId>;
  specs: readonly S[];
}

interface Member<S> {
  readonly cell: StreamPayload<S>;
  readonly spec: S;
}

export interface StreamCellPlan<S> {
  readonly cells: ReadonlySet<StreamPayload<S>>;
  readonly sourceOrder: readonly S[];
  readonly addOrder: readonly S[];
}

export const dependenciesOf = (spec: StreamPlacement): readonly NodeId[] =>
  [...(spec.parent != null ? [spec.parent] : []), ...(Array.isArray(spec.dependsOn) ? spec.dependsOn : [])];

export function planStreamCells<S extends StreamPlacement>(
  pending: Iterable<StreamPayload<S>>, exists: (id: NodeId) => boolean, isFresh: (id: NodeId) => boolean,
): (first: StreamPayload<S>) => StreamCellPlan<S> | undefined {
  const members = new Map<StreamPayload<S>, Member<S>[]>();
  const providers = new Map<NodeId, Member<S>>();
  for (const cell of pending) {
    const fresh: Member<S>[] = [];
    for (const spec of cell.specs) {
      if (!isFresh(spec.id)) continue;
      const member = { cell, spec };
      fresh.push(member);
      if (!providers.has(spec.id)) providers.set(spec.id, member);
    }
    members.set(cell, fresh);
  }

  return (first) => {
    const cells = new Set([first]);
    const edges = new Map<Member<S>, Member<S>[]>();
    // A cell joins the transaction with all its specs, even if only one supplies a missing parent.
    for (const cell of cells) {
      for (const member of members.get(cell) ?? []) {
        const holders: Member<S>[] = [];
        for (const id of dependenciesOf(member.spec)) {
          if (exists(id)) continue;
          const holder = providers.get(id);
          if (!holder || holder.cell.specs.length === 0) return undefined;
          cells.add(holder.cell);
          holders.push(holder);
        }
        edges.set(member, holders);
      }
    }
    const sourceOrder: S[] = [];
    const addOrder: S[] = [];
    const entered = new Set<Member<S>>();
    const finished = new Set<Member<S>>();
    const visit = (member: Member<S>): boolean => {
      if (finished.has(member)) return true;
      if (entered.has(member)) return false;
      entered.add(member);
      for (const holder of edges.get(member)!) if (!visit(holder)) return false;
      finished.add(member);
      addOrder.push(member.spec);
      return true;
    };
    for (const member of edges.keys()) {
      if (!visit(member)) return undefined;
      sourceOrder.push(member.spec);
    }
    return { cells, sourceOrder, addOrder };
  };
}
