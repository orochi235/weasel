/**
 * Following a connector off the page: a double-click on an off-page tag goes
 * to the page at the connector's far end and selects the shape there.
 */
import { fitViewToPage, resetView, placedPagesOf, pageIdOf, type Contribution } from '@weasel-js/core';
import {
  ActionDisabledReason, defineAction, type Action, type ActionDeps, type GestureBinding, type InvocationCtx,
} from '@weasel-js/routing';
import { bodyPredicate } from '@weasel-js/gestures';
import { diagramEdgeOf } from '../edgeTrait';
import { offPageTagOwner } from './trait';
import type {} from '../actionParamSchema';

/** The action that follows an off-page tag to its far page. */
export const FOLLOW_OFF_PAGE_ACTION_ID = 'diagram.followOffPage';

/** Where a tag leads: the shape at its connector's far end, and that shape's page. */
export interface OffPageTarget {
  tag: string;
  edge: string;
  node: string;
  page: string;
}

/** Where tag `tagId` leads, or `null` when it is no tag of a split connector, or the shape at the far end is gone. */
export function offPageTargetOf(scene: NonNullable<ActionDeps['scene']>, tagId: string): OffPageTarget | null {
  const node = scene.get(tagId as never);
  const tag = node === undefined ? null : offPageTagOwner(node);
  const edgeNode = tag === null ? undefined : scene.get(tag.edge as never);
  const split = edgeNode === undefined ? undefined : diagramEdgeOf(edgeNode)?.offPage;
  if (tag === null || split === undefined || !Array.isArray(edgeNode?.dependsOn)) return null;
  const far = tag.end === 'from' ? 1 : 0;
  const shape = edgeNode.dependsOn[far];
  if (shape === undefined || scene.get(shape) === undefined) return null;
  return { tag: tagId, edge: tag.edge, node: shape, page: pageIdOf(scene, shape) ?? (far === 1 ? split.to : split.from) };
}

/** Options for {@link createFollowOffPageAction}. */
export interface FollowOffPageOptions {
  /** Runs in place of the default, which selects `target.node` and fits the view to `target.page`. */
  follow?: (target: OffPageTarget, ctx: InvocationCtx) => void;
  /** Screen pixels the default leaves around the page it fits. Default 24. */
  padding?: number;
  /** The smallest scale the default may zoom out to, `fitViewToBounds`' default (0.1) if unset. Lower it for a page
   *  wider than ten views. */
  minScale?: number;
}

function tagUnder(deps: ActionDeps | undefined, at: { x: number; y: number } | undefined): OffPageTarget | null {
  if (deps?.scene === undefined || at === undefined) return null;
  const id = deps.nodeAtPoint?.(at);
  return id == null ? null : offPageTargetOf(deps.scene, id);
}

function followDefault(target: OffPageTarget, ctx: InvocationCtx, fit: Pick<FollowOffPageOptions, 'padding' | 'minScale'>): void {
  const { scene, selection, view } = ctx.deps;
  if (scene === undefined) return;
  selection?.set([target.node as never]);
  const page = placedPagesOf(scene).find((p) => p.id === target.page);
  const size = view?.hostSize?.();
  if (page === undefined || view === undefined || size == null) return;
  const to = fitViewToPage(page, size, view.get(), fit) ?? resetView(view);
  if (to) view.set(to);
}

/**
 * Goes to the far page of the off-page tag a double-click lands on, and
 * selects the shape at the connector's far end there. It declines a
 * double-click on anything else.
 */
export function createFollowOffPageAction(opts: FollowOffPageOptions = {}): Action {
  const { padding = 24, minScale } = opts;
  const follow = opts.follow ?? ((target: OffPageTarget, ctx: InvocationCtx) => followDefault(target, ctx, { padding, minScale }));
  return defineAction({
    id: FOLLOW_OFF_PAGE_ACTION_ID,
    label: 'Go to the other page',
    group: 'diagram',
    requires: ['scene', 'nodeAtPoint', 'selection', 'view'],
    eligible: { mode: 'normal' },
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const world = params?.press ?? params?.world;
        if (!world) return;
        const target = tagUnder(deps, world);
        if (target === null) return;
        follow(target, { world, modifiers: { alt: false, shift: false, meta: false, ctrl: false }, deps } as InvocationCtx);
      },
    },
    enabled: (deps, at) => (tagUnder(deps, at) !== null ? true : ActionDisabledReason.NotApplicable),
  });
}

const onBody = bodyPredicate((target) => target === 'selected-body' || target === 'unselected-body');

/** A double-click on a node's body; the action itself declines unless that node is an off-page tag. */
export function followOffPageBinding(actionId: string = FOLLOW_OFF_PAGE_ACTION_ID): GestureBinding {
  return { spec: { kind: 'doubleClick', target: { kindOf: onBody } }, actionId, opts: { id: `${actionId}.doubleClick` } };
}

/** Following off-page tags, as a contribution to pass as `ambient`. */
export function createDiagramOffPageContribution(opts: FollowOffPageOptions = {}): Contribution {
  return {
    id: 'weasel-diagram-off-page',
    eligibility: { always: true },
    actions: [createFollowOffPageAction(opts)],
    bindings: [followOffPageBinding()],
  };
}
