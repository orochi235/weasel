import { mediaList } from '@weasel-js/react/testing/mediaList';

/**
 * A `matchMedia` double with a manual `fire()`, which sends `change` whether or not the answer changed.
 *
 * Shared by every test that needs to drive the device profile's queries —
 * `useDeviceProfile` and `useCanvasSize` both watch them, and they must be
 * driven the same way or the two tests can disagree about what a density
 * change looks like.
 */
export function makeMatchMedia(matches: Record<string, boolean>) {
  const state = { ...matches };
  /** Each list with a subscription, and how many it has. */
  const live = new Map<ReturnType<typeof mediaList>, number>();
  const watching = (query: string) => [...live.keys()].filter((list) => list.media === query);
  const mm = (query: string) => {
    const list = mediaList(query, () => state[query] ?? false, (_, added) => {
      const count = (live.get(list) ?? 0) + (added ? 1 : -1);
      if (count > 0) live.set(list, count);
      else live.delete(list);
    });
    return list;
  };
  return {
    mm,
    fire(query: string, matches: boolean) {
      state[query] = matches;
      for (const list of watching(query)) {
        list.dispatchEvent(Object.assign(new Event('change'), { media: query, matches }));
      }
    },
    listenerCount: (query: string) => watching(query).reduce((n, list) => n + live.get(list)!, 0),
  };
}
