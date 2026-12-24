import { createLatest, type Latest } from '@weasel-js/registry';
import { useEffect, useInsertionEffect, useState, version } from 'react';

const [major = 0, minor = 0] = version.split('.').map(Number);
/** Before 19.2, React skips the insertion cleanups of a tree removed while a Suspense boundary hides it. */
const SKIPS_HIDDEN_REMOVALS = major < 19 || (major === 19 && minor < 2);

/**
 * A {@link Latest} for one component, dropped when it unmounts: an answer that lands after is no one's. It is
 * dropped in the commit that removes the component, before any layout effect of that commit runs. A component
 * a Suspense boundary hides is still mounted, and keeps its ticket.
 */
export function useLatestOnly(): Latest {
  const [latest] = useState(createLatest);
  // Hiding a tree disconnects its layout effects, and an Activity's its passive ones too, but never its insertion effects.
  useInsertionEffect(() => latest.drop, [latest]);
  useEffect(() => (SKIPS_HIDDEN_REMOVALS ? latest.drop : undefined), [latest]);
  return latest;
}
