import type { PrefLeaf } from '@weasel-js/prefs';
import { prefDrawsNoControl } from '../leafKinds/PrefWords';
import { prefDrawsActionRow } from '../leafKinds/registeredActions';

export function leafRowStyle(leaf: PrefLeaf, custom: boolean): 'words' | 'bare' | 'labeled' {
  if (!custom && prefDrawsNoControl(leaf)) return 'words';
  return leaf.block || (!custom && prefDrawsActionRow(leaf)) ? 'bare' : 'labeled';
}

export function leafRowHolds(leaf: PrefLeaf, custom: boolean): boolean {
  return custom || (leaf.kind !== 'object' && leaf.kind !== 'union');
}
