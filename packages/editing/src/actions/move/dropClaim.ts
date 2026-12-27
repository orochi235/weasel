import { createPart } from '@weasel-js/registry';

/** By gesture context: which behavior owns this frame's drop, and which last announced a snap. */
const dropOf = createPart((_ctx: object) => ({ owner: null as object | null, announcer: null as object | null }));

/** Start a frame, its drop unclaimed. */
export function openDrop(ctx: object): void {
  dropOf(ctx).owner = null;
}

/** Claim this frame's drop for `owner`: whether it has it. Behaviors ask in binding order, as the release asks them,
 *  so the first that would answer owns the preview too. */
export function claimDrop(ctx: object, owner: object): boolean {
  const drop = dropOf(ctx);
  drop.owner ??= owner;
  return drop.owner === owner;
}

/** Whether another behavior owns this frame's drop, so `owner` shows nothing of its own. */
export function dropPreempted(ctx: object, owner: object): boolean {
  const drop = dropOf(ctx).owner;
  return drop !== null && drop !== owner;
}

/** Record that the snap announced on the context is `owner`'s. */
export function announceSnap(ctx: object, owner: object): void {
  dropOf(ctx).announcer = owner;
}

/** Whether the snap last announced is `owner`'s to withdraw. */
export function announcedSnap(ctx: object, owner: object): boolean {
  return dropOf(ctx).announcer === owner;
}
