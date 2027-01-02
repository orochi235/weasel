import { refusePageMembership } from '../layers/pageMembership';
/**
 * What a node declares for its children — the unit scope they are shown in and
 * the clip they are drawn in — and what makes it a page or the page run: the
 * kit ops that write each, and the scene methods that record them.
 */
import type { UnitScope } from '@weasel-js/quantity';
import type { LockGuard } from '../sessions/lockGuard';
import { own } from '../store/owned';
import { sameValue } from '../posing/sameValue';
import type { Node, NodeClip, NodeId, RegisteredOp } from '../types';
import type { PageInfo, PageRunInfo } from '../../pages/pageNodes';
import type { NodeLod } from '../nodeState/nodeLod';
import { refusePageRunOrigin, refuseTiltedPage } from '../layers/uprightPages';

/** The scene methods that write a node's declared `units`, `clip`, `page`, `pageRun` and `lod`, each one undo step. */
export interface SceneDeclaredFieldSetters {
  /** Declare the unit scope of container `id`, or clear it with `null`. */
  setUnits(id: NodeId, units: UnitScope | null): void;
  /** Declare the clip `id` draws its children in (see `SceneNode.clip`), or clear it with `null`. */
  setClip(id: NodeId, clip: NodeClip | null): void;
  /** Make `id` a page with `page` as its name and meta, or stop it being one with `null`. Page edits go through
   *  `pageEdits`, which keep the run laid out; this is the write under them. */
  setPage(id: NodeId, page: PageInfo | null): void;
  /** Make root `id` the page run with these settings, or stop it being one with `null`. */
  setPageRun(id: NodeId, pageRun: PageRunInfo | null): void;
  /** Declare the rungs `id` draws at each size on screen (see `SceneNode.lod`), or clear them with `null`. */
  setLod(id: NodeId, lod: NodeLod | null): void;
}

/** What `createDeclaredFieldSetters` needs from the scene it is built into. */
export interface DeclaredFieldSettersEnv<TData, TLayer extends string, TPose> {
  register(kind: string, handler: RegisteredOp<unknown>): void;
  nodes: ReadonlyMap<NodeId, Node<TData, TLayer, TPose>>;
  requireNode(id: NodeId): Node<TData, TLayer, TPose>;
  refuse: LockGuard<TLayer>['refuse'];
  /** Drop what derives from `id`, its own derivations included, after a field of it was written in place. */
  fieldWritten(id: NodeId): void;
  record(kind: string, payload: unknown, label: string): void;
}

type Declared = { units?: UnitScope; clip?: NodeClip; page?: PageInfo; pageRun?: PageRunInfo; lod?: NodeLod };
type Field = keyof Declared;
interface DeclaredPayload { id: NodeId; from?: unknown; to?: unknown }

/** Stored only while declared, so a snapshot of a node declaring none carries neither. */
function write(node: Declared, field: Field, to: unknown): void {
  if (to === undefined) delete node[field];
  else (node as Record<Field, unknown>)[field] = own(to);
}

const KIND: Record<Field, string> = {
  units: 'kit:setUnits', clip: 'kit:setClip', page: 'kit:setPage', pageRun: 'kit:setPageRun', lod: 'kit:setLod',
};

/** The op kinds these setters record, each naming one node by `id`. */
export const DECLARED_FIELD_KINDS: readonly string[] = Object.values(KIND);

/** The field each of {@link DECLARED_FIELD_KINDS} writes, by kind. */
export const DECLARED_FIELD_OF: ReadonlyMap<string, Field> = new Map(Object.entries(KIND).map(([field, kind]) => [kind, field as Field]));

/** Register the `KIND` ops, and answer with the scene methods that record them. */
export function createDeclaredFieldSetters<TData, TLayer extends string, TPose>(
  env: DeclaredFieldSettersEnv<TData, TLayer, TPose>,
): SceneDeclaredFieldSetters {
  const place = (id: NodeId, field: Field, value: unknown): void => {
    write(env.requireNode(id), field, value);
    env.fieldWritten(id);
  };
  for (const field of ['units', 'clip', 'page', 'pageRun', 'lod'] as const) {
    env.register(KIND[field], {
      apply: (p) => { const { id, to } = p as DeclaredPayload; place(id, field, to); },
      revert: (p) => { const { id, from } = p as DeclaredPayload; place(id, field, from); },
    });
  }

  const set = (field: Field, label: string, verb: string) => (id: NodeId, to: unknown): void => {
    const node = env.requireNode(id);
    const from = (node as Declared)[field];
    env.refuse(id, verb);
    if (field === 'pageRun') {
      refusePageRunOrigin(label, to);
    }
    if (sameValue(from, to ?? undefined)) return;
    if ((field === 'page' || field === 'pageRun') && to != null) {
      const fields = field === 'page' ? { page: to } : { pageRun: to };
      refuseTiltedPage(label, id, node.pose, fields);
      refusePageMembership(label, env.nodes, id, node.parent, fields);
    }
    env.record(KIND[field], { id, from, to: to ?? undefined } satisfies DeclaredPayload, label);
  };

  return {
    setUnits: set('units', 'setUnits', 'set the units of'),
    setClip: set('clip', 'setClip', 'set the clip of'),
    setPage: set('page', 'setPage', 'set the page of'),
    setPageRun: set('pageRun', 'setPageRun', 'set the page run of'),
    setLod: set('lod', 'setLod', 'set the level of detail of'),
  };
}
