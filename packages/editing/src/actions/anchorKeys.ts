import { ActionDisabledReason, type ActionDeps } from '@weasel-js/routing';

/**
 * Whether a key bound to both a node action and its anchor twin addresses the anchors: a path is open with an
 * anchor or an extension mark selected in it. Then the node action stands aside even when the anchor twin is
 * disabled (a delete the path refuses, a nudge an extension refuses), so the key does nothing rather than act on
 * the whole node. With a path open and nothing selected in it, the key is the node's.
 */
export function keyAddressesAnchors(deps: ActionDeps | undefined): boolean {
  const open = deps?.editAnchors;
  if (!open?.editingId) return false;
  return open.selectedAnchors.size > 0 || !!open.selectedMark;
}

/** `answer`, unless the key addresses the anchors ({@link keyAddressesAnchors}), when the node action is not the one
 *  it means. */
export function unlessAnchorsAddressed(
  deps: ActionDeps | undefined,
  answer: () => true | ActionDisabledReason,
): true | ActionDisabledReason {
  return keyAddressesAnchors(deps) ? ActionDisabledReason.NotApplicable : answer();
}
