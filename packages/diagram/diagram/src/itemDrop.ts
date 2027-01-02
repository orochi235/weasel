/**
 * An item carried in from a list outside the canvas — a palette the host
 * renders — and dropped onto a shape, a container, or the bare canvas. The
 * host makes an element a source with {@link dragItemProps}; the canvas hears
 * the carry, draws where it would land, and reports the drop. Nothing is
 * written: the host adds what the item stands for to its data.
 */
import { refusalOf, type Contribution, type DropVerdict, type RectPose, type Scene } from '@weasel-js/core';
import {
  startCarry, isPrimaryPress, type Action, type ActionDeps, type Carry, type CarryCallbacks, type DepName,
  type InvocationCtx, type OngoingHandle, type OngoingOverlay,
} from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import type { Point as Vec2 } from '@weasel-js/geom';
import { SNAP_ROLES, snapMods } from '@weasel-js/core/engine';
import type { SnapMods } from '@weasel-js/core';
import { useMemo, type PointerEvent as ReactPointerEvent } from 'react';
import type { DiagramSceneData } from './dataTypes';
import { itemDropTargetAt, outlineOf, type ItemDropTarget } from './itemDropTarget';
import type { DiagramDrop } from './containers/canDropInto';
import type { ParticipantSource } from './portAffordance';

export type { ItemDropTarget } from './itemDropTarget';

/** The carry type an item travels as. */
export const DIAGRAM_ITEM_CARRY = 'weasel-diagram/item';

/** The action a carried item's drop runs. */
export const DROP_ITEM_ACTION_ID = 'diagram.dropItem';

/** An item dropped on the diagram: the host's own value, and where it landed. */
export interface ItemDrop extends ItemDropTarget {
  item: unknown;
}

/** Whether `item` may land where `target` says. */
export type CanDropItem = (item: unknown, target: ItemDropTarget) => DropVerdict;

/** Carry `item` from the press `down` over the page; a diagram the pointer is
 *  released over reports it to `onDropItem`. */
export function startItemDrag(down: PointerEvent | ReactPointerEvent, item: unknown, cb?: CarryCallbacks): Carry {
  return startCarry(down.currentTarget as Element, down, { type: DIAGRAM_ITEM_CARRY, value: item }, cb);
}

/** Props that make an element a source of `item`: a press with the main
 *  button carries it. Give the element `touch-action: none` for touch. */
export function dragItemProps(item: unknown, cb?: CarryCallbacks): { onPointerDown: (e: ReactPointerEvent) => void } {
  return {
    onPointerDown: (e) => {
      if (!isPrimaryPress(e)) return;
      e.preventDefault();
      startItemDrag(e, item, cb);
    },
  };
}

/** Options for {@link createItemDropAction}. */
export interface ItemDropOptions {
  participants: ParticipantSource<RectPose>;
  /** Default: every drop lands. */
  canDrop?: CanDropItem;
  /** Deps `report` reads beyond the scene, such as `insert` and `snap` to add the item itself. */
  requires?: readonly DepName[];
  /** Hears a drop that lands, with the canvas's deps as the carry came over it: `scene` and whatever `requires` names. */
  report: (drop: ItemDrop, deps: ActionDeps, mods: SnapMods) => void;
  /**
   * Where `item` lands at `at`, for a host that adds it by a rule of its own: the container or lane it will become a
   * member of, or `null` for the top level. The carry then outlines only that container, reports it as both
   * `target` and `container` with no `index`, and draws no insertion bar. Answer it from the rule the add follows,
   * so the preview promises what the drop does. Default: the item is placed as a shape would be, in the innermost
   * container under the pointer that admits a shape, at the place among its members nearest the pointer.
   * A `DiagramDrop` with `refuse` names the container that turns the item away: it is drawn refused, with the reason,
   * and a release there drops nothing.
   */
  landing?: (item: unknown, at: Vec2, deps: ActionDeps) => string | null | DiagramDrop;
}

type DiagramScene = Scene<DiagramSceneData, 'main', RectPose>;

const ANY = 'optional' as const;

/** The ongoing action a carried item runs from coming over the canvas to its release. */
export function createItemDropAction(opts: ItemDropOptions): Action {
  const { participants, report, canDrop = () => true, requires = [], landing } = opts;
  return {
    id: DROP_ITEM_ACTION_ID,
    label: 'Drop an item',
    group: 'diagram',
    modifierRoles: SNAP_ROLES,
    requires: [...new Set<DepName>(['scene', 'canDropInto', ...requires])],
    defaultBinding: [{
      spec: { kind: 'carry', types: [DIAGRAM_ITEM_CARRY], mods: { alt: ANY, ctrl: ANY, meta: ANY, shift: ANY } },
      opts: { id: `${DROP_ITEM_ACTION_ID}.carry` },
    }],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const scene = ctx.deps.scene as DiagramScene | undefined;
        if (scene === undefined || ctx.carry === undefined) return {};
        const item = ctx.carry.value;
        // The dispatcher hands an ongoing handle's onEnd no deps, so report gets these.
        const { deps } = ctx;
        // Asked at each move, not once per place: the target hands the host the pointer too.
        const landAt = landing === undefined ? undefined : (at: Vec2) => landing(item, at, deps);
        const over = (at: Vec2) => {
          const { gap, refuse, ...drop } = itemDropTargetAt(scene, at, landAt, deps.canDropInto);
          return { drop, gap, verdict: refuse === undefined ? canDrop(item, drop) : { refuse } };
        };
        let pointer = { ...ctx.world };
        let generation = participants.generation?.();
        let now = over(pointer);
        let open = true;
        return {
          kind: 'diagram-item-drop',
          onMove(moveCtx) {
            pointer = { ...moveCtx.world };
            generation = participants.generation?.();
            now = over(pointer);
          },
          overlay(): readonly OngoingOverlay[] | null {
            if (!open) return null;
            const current = participants.generation?.();
            if (current === undefined || generation === undefined || current.length !== generation.length ||
              current.some((key, i) => !Object.is(key, generation?.[i]))) {
              now = over(pointer);
              generation = current;
            }
            const { drop, gap, verdict } = now;
            if (verdict === false) return null;
            const reason = refusalOf(verdict);
            // Over bare canvas there is nothing to outline, but a refusal still says why at the pointer.
            if (drop.target === null) return reason === null ? null : [{ kind: 'reason', at: drop.at, text: reason }];
            const out: OngoingOverlay[] = outlineOf(scene, drop.target, reason === null ? 'target' : 'refused');
            if (reason !== null) out.push({ kind: 'reason', at: drop.at, text: reason });
            else if (gap !== null) out.push({ kind: 'polyline', points: [gap.a, gap.b], role: 'insert' });
            return out;
          },
          onEnd(endCtx, reason) {
            open = false;
            if (reason !== 'commit') return;
            now = over(endCtx.world);
            if (now.verdict === true) report({ item, ...now.drop }, deps, snapMods(endCtx));
          },
        };
      },
    },
  };
}

/** The item drop as a contribution, to pass as `ambient`. */
export function createItemDropContribution(opts: ItemDropOptions): Contribution {
  return {
    id: 'weasel-diagram-item-drop',
    eligibility: { always: true },
    actions: [createItemDropAction(opts)],
  };
}

/** The item drop `DiagramView` installs while `onDropItem` is set, asking the latest `canDropItem`. */
export function useItemDrop(
  participants: ParticipantSource<RectPose>,
  props: { onDropItem?: ((drop: ItemDrop) => void) | undefined; canDropItem?: CanDropItem | undefined },
): Contribution | null {
  const latest = useLatest(props);
  const on = props.onDropItem !== undefined;
  return useMemo(() => (on
    ? createItemDropContribution({
        participants,
        canDrop: (item, target) => latest.current.canDropItem?.(item, target) ?? true,
        report: (drop) => latest.current.onDropItem?.(drop),
      })
    : null), [on, participants, latest]);
}
