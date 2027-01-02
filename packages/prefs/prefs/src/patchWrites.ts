import { setOwn } from '@weasel-js/registry';
import { isPrefScope, repairPrefValue, type PrefSelection } from '@weasel-js/prefs-schema';
import { readSelectorsOf, writtenSelectorsOf } from './selectors';
import type { SnapshotSource } from './snapshot';

type PatchSource = Pick<SnapshotSource, 'leaves' | 'selectors' | 'readSelectors' | 'admitted' | 'groups' | 'validators'>;

/** Apply whole scopes, then selectors, then the values scoped by the options those writes actually selected. */
export function applyPreferencePatch(
  source: PatchSource,
  values: Iterable<readonly [string, unknown]>,
  read: (path: string) => unknown,
  write: (path: string, value: unknown, at: PrefSelection) => void,
): void {
  const selectors = readSelectorsOf(source);
  const requested: Record<string, string> = {};
  const changedSelectors: string[] = [];
  const stages: [Array<readonly [string, unknown]>, Array<readonly [string, unknown]>, Array<readonly [string, unknown]>, Array<readonly [string, unknown]>] = [[], [], [], []];
  for (const item of values) {
    const [path, value] = item;
    const leaf = source.leaves.get(path);
    if (!leaf) continue;
    const selector = selectors.has(path);
    if (selector) changedSelectors.push(path);
    if (isPrefScope(value)) stages[0].push(item);
    else if (!selector) stages[3].push(item);
    else {
      const option = repairPrefValue(leaf, value, source.validators);
      if (typeof option === 'string') setOwn(requested, path, option);
      stages[writtenSelectorsOf(source, leaf).length === 0 ? 1 : 2].push(item);
    }
  }
  for (const stage of stages.slice(0, 3)) {
    for (const [path, value] of stage) write(path, value, requested);
  }
  const effective: Record<string, string> = {};
  if (stages[3].length > 0) {
    for (const path of changedSelectors) {
      const option = read(path);
      if (typeof option === 'string') setOwn(effective, path, option);
    }
    for (const [path, value] of stages[3]) write(path, value, effective);
  }
}
