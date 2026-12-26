import { createLatest, type Latest } from '@weasel-js/registry';
import { useEffect, useInsertionEffect, useState } from 'react';
import { SKIPS_HIDDEN_REMOVALS } from './useOnRemoval';

/**
 * A {@link Latest} for one component, dropped when it unmounts: an answer that lands after is no one's. It is
 * dropped in the commit that removes the component, before any layout effect of that commit runs. A component
 * a Suspense boundary hides is still mounted, and keeps its ticket; on React before 19.2, one removed while hidden
 * is dropped in that commit's passive effects, after its layout effects.
 */
export function useLatestOnly(): Latest {
  const [latest] = useState(createLatest);
  // Hiding a tree disconnects its layout effects, and an Activity's its passive ones too, but never its insertion effects.
  useInsertionEffect(() => latest.drop, [latest]);
  useEffect(() => (SKIPS_HIDDEN_REMOVALS ? latest.drop : undefined), [latest]);
  return latest;
}
