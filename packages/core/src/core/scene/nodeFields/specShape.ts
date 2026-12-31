import { getOwn, setOwn } from '@weasel-js/registry';
import type { KitOpsEnv } from '../ops/kitOps';
import type { AddNodeSpec, Node, Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';

const fields = [
  'kind', 'pickable', 'consumesChildren', 'derivePath', 'derivePose', 'clipFromPose', 'copiesFromPose',
] as const;

function specShape<TData, TLayer extends string, TPose>(spec: AddNodeSpec<TData, TLayer, TPose>) {
  const { kind, pickable, consumesChildren, derivePath, derivePose, clipFromPose, copiesFromPose } = spec;
  return { kind, pickable, consumesChildren, derivePath, derivePose, clipFromPose, copiesFromPose };
}

const op = 'kit:reconcileShape';

interface ShapeChange {
  id: NodeId;
  from: Record<string, unknown>;
  to: Record<string, unknown>;
}

export function reconcileShape<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  node: Node<TData, TLayer, TPose>,
  before: AddNodeSpec<TData, TLayer, TPose>,
  after: AddNodeSpec<TData, TLayer, TPose>,
): void {
  const previous = specShape(before);
  const next = specShape(after);
  const live: Partial<Record<typeof fields[number], unknown>> = node;
  const from: Record<string, unknown> = {};
  const to: Record<string, unknown> = {};
  for (const field of fields) {
    const value = getOwn(next, field);
    if (getOwn(previous, field) === value) continue;
    setOwn(from, field, getOwn(live, field));
    setOwn(to, field, value);
  }
  if (Object.keys(to).length) scene.recordOp<ShapeChange>({ kind: op, payload: { id: node.id, from, to } });
  if (before.layout !== after.layout) scene.setLayout(node.id, after.layout ?? null);
}

export function registerSpecShape<TData, TLayer extends string, TPose>(
  env: KitOpsEnv<TData, TLayer, TPose>,
): void {
  const place = (id: NodeId, shape: Record<string, unknown>): void => {
    const node = env.store.requireNode(id);
    for (const field of fields) {
      if (!Object.hasOwn(shape, field)) continue;
      const value = getOwn(shape, field);
      if (value === undefined) Reflect.deleteProperty(node, field);
      else setOwn(node, field, value);
    }
    env.invalidateOrder();
    env.store.fieldWritten(id);
  };
  env.register(op, {
    apply(payload) {
      const { id, to } = payload as ShapeChange;
      place(id, to);
    },
    revert(payload) {
      const { id, from } = payload as ShapeChange;
      place(id, from);
    },
  });
}
