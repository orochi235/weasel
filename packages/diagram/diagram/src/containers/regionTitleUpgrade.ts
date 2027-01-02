/** Loads a scene saved before a region's title was marked, when only its id named it. */
import type { NodeUpgrade } from '@weasel-js/core';
import { titleIdOf } from './trait';

/** Give saved titles the same structural association as newly built titles. */
export const upgradeRegionTitle: NodeUpgrade = (node) => {
  const data = node.data as { text?: unknown; regionTitle?: unknown } | null | undefined;
  if (node.parent == null || node.pickable !== false || typeof data?.text !== 'string') return node;
  if (data.regionTitle !== true && node.id !== titleIdOf(node.parent)) return node;
  return node.scrollWithParent === false && data.regionTitle === true
    ? node : { ...node, scrollWithParent: false, data: { ...data, regionTitle: true } };
};
