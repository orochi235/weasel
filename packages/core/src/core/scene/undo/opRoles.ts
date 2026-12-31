/** What each kit op kind does to the one node or layer it is an op of, or for a removal, the several. */
import { DECLARED_FIELD_KINDS } from '../nodeFields/declaredFieldSetters';
import { NODE_FLAG_KINDS } from '../nodeState/nodeFlags';

/** Whether an op of `kind` puts its node or layer in, takes it out, or edits it in place. `of` is null for a kind that is
 *  of no node or layer the scene knows, a consumer's own included. */
export type OpRole = { readonly kind: string } & (
  | { readonly of: 'node' | 'layer'; readonly does: 'add' | 'remove' | 'edit' }
  | { readonly of: null; readonly does: null }
);

const role = (of: 'node' | 'layer', does: 'add' | 'remove' | 'edit', ...kinds: readonly string[]): [string, OpRole][] =>
  kinds.map((kind) => [kind, { kind, of, does }]);

const ROLES = new Map<string, OpRole>([
  ...role('node', 'add', 'kit:add'),
  ...role('node', 'remove', 'kit:remove'),
  ...role('node', 'edit', 'kit:setPose', 'kit:setData', 'kit:setDependsOn', 'kit:setLayout', 'kit:setLayer', 'kit:move',
    'kit:reconcileShape', ...DECLARED_FIELD_KINDS, ...NODE_FLAG_KINDS),
  ...role('layer', 'add', 'kit:addLayer'),
  ...role('layer', 'remove', 'kit:removeLayer'),
  ...role('layer', 'edit', 'kit:setLayerVisible', 'kit:setLayerLocked', 'kit:setLayerParallax', 'kit:renameLayer', 'kit:moveLayer'),
]);

let last: OpRole = { kind: '', of: null, does: null };

/** The role of `kind`. */
export function roleOf(kind: string): OpRole {
  // A batch or a drag is a run of one kind.
  if (kind === last.kind) return last;
  let known = ROLES.get(kind);
  if (known === undefined) {
    // Kept, so every op of a consumer's kind shares one.
    known = { kind, of: null, does: null };
    ROLES.set(kind, known);
  }
  last = known;
  return known;
}

interface SubjectPayload {
  readonly id?: string;
  readonly layer?: string;
  readonly record?: { readonly id: string };
  readonly nodes?: readonly { readonly id: string }[];
}

/** The id of the one node or layer an op of `role` adds or edits, read from its `payload`. */
export function subjectOf(role: OpRole, payload: unknown): string | undefined {
  const p = payload as SubjectPayload | null | undefined;
  if (role.of === 'node') return p?.id;
  return role.does === 'edit' ? p?.layer : p?.record?.id;
}

/** The nodes, or the layer, a removal of `role` takes, read from its `payload`. */
export function takenBy(role: OpRole, payload: unknown): readonly { readonly id: string }[] {
  const { nodes, record } = payload as SubjectPayload;
  if (role.of === 'node') return nodes ?? [];
  return record === undefined ? [] : [record];
}
