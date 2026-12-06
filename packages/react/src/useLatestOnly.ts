import { createLatest, type Latest } from '@weasel-js/registry';
import { useLayoutEffect, useState } from 'react';

/**
 * A {@link Latest} for one component, dropped when it unmounts: an answer that lands after is no one's. It is
 * dropped in the commit that removes the component, before any layout effect of that commit runs.
 */
export function useLatestOnly(): Latest {
  const [latest] = useState(createLatest);
  useLayoutEffect(() => latest.drop, [latest]);
  return latest;
}
