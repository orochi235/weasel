/** One transition's hold on a node: its creation order, and whether its tweens have started there. */
interface LiveItem {
  order: number;
  running: boolean;
}

/** Per animator and pose-tween namespace, a stop for each node a transition is running or
 *  waiting to run. A tween started under a cancelKey cancels the one holding it without running
 *  its `onDone`, so a transition reaching a node stops the others there itself, or theirs would
 *  never end. */
const LIVE_ITEMS = new WeakMap<object, Map<string, Map<() => void, LiveItem>>>();

/** Hold `stop` as waiting to run on the node `ns` names, for the transition created `order`th. */
export function trackItem(animator: object, ns: string, stop: () => void, order: number): void {
  const byNs = LIVE_ITEMS.get(animator) ?? new Map<string, Map<() => void, LiveItem>>();
  LIVE_ITEMS.set(animator, byNs);
  if (!byNs.has(ns)) byNs.set(ns, new Map());
  byNs.get(ns)!.set(stop, { order, running: false });
}

export function untrackItem(animator: object, ns: string, stop: () => void): void {
  const byNs = LIVE_ITEMS.get(animator);
  const live = byNs?.get(ns);
  if (!byNs || !live) return;
  live.delete(stop);
  if (live.size === 0) byNs.delete(ns);
}

/**
 * @internal Interrupt transitions on the node `ns` names. With no `starter`, every one. With one,
 * the transition starting there, as d3 does: the one running, and those waiting that were created
 * before it; one created after it still runs when its turn comes. Marks `starter` running.
 */
export function interruptNode(
  animator: object,
  ns: string,
  starter?: { stop: () => void; order: number; active: () => boolean },
): void {
  const live = LIVE_ITEMS.get(animator)?.get(ns);
  if (!live) return;
  const own = starter && live.get(starter.stop);
  if (own) own.running = true;
  for (const [stop, item] of [...live]) {
    if (starter && !starter.active()) return;
    if (stop === starter?.stop || !live.has(stop)) continue;
    if (!starter || item.running || item.order < starter.order) stop();
  }
}
