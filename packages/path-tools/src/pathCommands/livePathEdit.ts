import type { Action, InvocationCtx } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction, resolveParams } from '@weasel-js/routing';
import type { PointOrigin, PolygonPath } from '@weasel-js/geom';
import type { PrefGroup, PrefNumber } from '@weasel-js/prefs-schema';
import type { Op } from '@weasel-js/core';
import { commitOps, type PathNode, pathOperationTags, operandPathNodes, withoutAnchorData, withPath } from '@weasel-js/core';
import { getOwn, isFiniteNumber } from '@weasel-js/registry';

/** New geometry for a node, with where each of its points came from on the node's own path
 *  (`editAnchorSetTracked`), which `anchorData` carries per-anchor data by. */
export interface TrackedPathEdit {
  path: PolygonPath;
  origins: readonly (PointOrigin | null)[];
}

/** One node a live path command is editing: its new path, and that path's origins where `edit` gave them. */
export interface LivePathEdit {
  node: PathNode;
  path: PolygonPath;
  origins?: readonly (PointOrigin | null)[];
}

/** What one live path command does with its parameter, reading params `P`. */
export interface LivePathEditSpec<P = Record<string, unknown>> {
  id: string;
  label: string;
  icon?: Action['icon'];
  /** The param the UI drives: a number leaf of `params`, whose default is its value when none is given. */
  param: keyof P & string;
  /** Every param the command reads, as the form the last-operation panel shows after a commit. */
  params: PrefGroup;
  /** The geometry `node` takes at `value`, or null for none. `params` is
   *  every param the edit was last given, for a command that reads more than
   *  `param`. */
  edit(node: PathNode, value: number, params: Readonly<Partial<P>>): PolygonPath | TrackedPathEdit | null;
  /** The ops committing `next`, made at `value`, for the edited nodes. */
  commit(deps: InvocationCtx['deps'], next: ReadonlyMap<string, LivePathEdit>, value: number): Op[];
  /** Ids to select after the commit; the selection stands when absent. */
  selectAfter?(ops: Op[]): string[];
  /** Whether the command commits copies instead of reshaping its sources. */
  copiesSources?: boolean;
  /** Whether the preview draws over the source, which stays in view. */
  overlaysSource?: boolean;
  /** The per-anchor fields (widths, colors) `node` carries onto `path`, laid over the preview's data; a
   *  command's `commit` lays the same over its own. `origins` is what `edit` answered beside the path. Absent, the
   *  preview shows none where `edit` gives no origins, and else drops any that no longer fit. */
  anchorData?(node: PathNode, path: PolygonPath, origins?: readonly (PointOrigin | null)[]): Record<string, unknown>;
}

/** `node` storing `path` as `spec` previews it: its `anchorData` laid over what `withPath` makes. */
function previewShape(spec: Pick<LivePathEditSpec, 'anchorData'>, { node, path, origins }: LivePathEdit) {
  const stored = withPath(node, path);
  // A matching count of anchors does not make them the same anchors.
  const known = origins !== undefined || spec.anchorData !== undefined;
  const shape = stored && !known ? { pose: stored.pose, data: withoutAnchorData(stored.data) } : stored;
  const carried = shape && spec.anchorData?.(node, path, origins);
  return shape && carried && Object.keys(carried).length > 0 ? { pose: shape.pose, data: { ...(shape.data as object), ...carried } } : shape;
}

function sameParams(a: object, b: object): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.is(Reflect.get(a, k), Reflect.get(b, k)));
}

/**
 * An ongoing action over the selected path nodes driven by one number — a
 * slider's tolerance or distance — and by any other params it reads. `begin`
 * with the params shows the result as a preview; each update that changes
 * one recomputes it; committing writes it as one undo
 * entry, and canceling leaves the scene untouched. A commit is the last
 * operation, which its handle replays from the paths as they were at the start.
 */
export function createLivePathEditAction<P = Record<string, unknown>>(spec: LivePathEditSpec<P>): Action {
  const leaf = getOwn(spec.params.children, spec.param) as PrefNumber | undefined;
  if (leaf?.kind !== 'number' || typeof leaf.default !== 'number') {
    throw new Error(`createLivePathEditAction: "${spec.id}" has no number leaf "${spec.param}" with a default in its params`);
  }
  const initial = leaf.default;
  const edit = spec.copiesSources ? undefined : 'in-place';
  return defineAction<string, P>({
    id: spec.id,
    label: spec.label,
    icon: spec.icon,
    tags: pathOperationTags('command'),
    eligible: { capability: 'shape.create' },
    requires: ['operands', 'scene', 'applyOps', 'view'],
    params: spec.params,
    invoker: {
      timing: 'ongoing',
      replays: true,
      start(ctx, opts) {
        const nodes = operandPathNodes(ctx.deps, edit);
        if (nodes.length === 0) return {};
        const read = (params: Readonly<Partial<P>> | undefined): number | null => {
          const v = params?.[spec.param];
          return isFiniteNumber(v) ? v : null;
        };
        const given = resolveParams(opts?.params);
        const none: Partial<P> = {};
        let params: Readonly<Partial<P>> = { ...none, ...given, ...ctx.params };
        let value = read(ctx.params) ?? read(given) ?? initial;
        type Entry = LivePathEdit & { shape?: ReturnType<typeof withPath> };
        let current = new Map<string, Entry>();
        const recompute = () => {
          current = new Map();
          for (const node of nodes) {
            const next = spec.edit(node, value, params);
            if (next) current.set(node.id, { node, ...('origins' in next ? { path: next.path, origins: next.origins } : { path: next }) });
          }
        };
        recompute();
        const shapeOf = (id: string) => {
          const entry = current.get(id);
          if (!entry) return null;
          if (entry.shape === undefined) entry.shape = previewShape(spec, entry);
          return entry.shape;
        };
        const commit = (): void => {
          const done = current;
          current = new Map();
          if (done.size === 0) return;
          const ops = spec.commit(ctx.deps, done, value);
          const after = spec.selectAfter?.(ops);
          commitOps(ctx.deps, ops, spec.label, after ? { select: after } : {});
        };
        return {
          kind: spec.id,
          onMove(moveCtx: InvocationCtx<P>): void {
            const moved = moveCtx.params;
            if (!moved) return;
            const next = read(moved) ?? value;
            const merged = { ...params, ...moved };
            if (next === value && sameParams(merged, params)) return;
            value = next;
            params = merged;
            recompute();
          },
          onEnd(_endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            if (reason === 'cancel') current = new Map();
            else commit();
          },
          params: () => ({ ...params, [spec.param]: value }),
          replay(next) {
            value = read(next) ?? value;
            params = { ...params, ...next };
            recompute();
            commit();
          },
          previewIds: () => (current.size > 0 ? [...current.keys()] : null),
          previewPose: (id: string) => shapeOf(id)?.pose ?? null,
          previewData: (id: string) => {
            const shape = shapeOf(id);
            return shape ? { base: current.get(id)?.node.shown.data, value: shape.data } : undefined;
          },
          ...(spec.overlaysSource ? { previewHidesSource: false } : {}),
        };
      },
    },
    enabled: (deps) => (operandPathNodes(deps, edit).length > 0 ? true : ActionDisabledReason.SelectionRequired),
  });
}
