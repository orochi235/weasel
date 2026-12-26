import type { HistoryRestore, PersistedScene } from '@weasel-js/core';
import { isEarlierLink, restoreUpgradedHistory, withDerivedLinks } from '../25-followers/savedLinks';
import { isEarlierLabel, withTextLabels } from './label';

/** A saved scene from any earlier chapter, as this one draws it: its links made followers of their boxes (Chapter
 *  25's form), and its labels text nodes (this chapter's). A scene of this chapter's own comes back as it was. */
export function upgradeSaved<TSaved extends Parameters<typeof withDerivedLinks>[0]>(saved: TSaved): TSaved {
  return withTextLabels(withDerivedLinks(saved));
}

/** The history saved beside a scene put back, unless it would bring back a link or a label in an earlier chapter's
 *  form, which `upgradeSaved` rewrites in a scene but no history is rewritten for: then it is reported mismatched. */
export function restoreSavedHistory(scene: PersistedScene<unknown, string, unknown>, paired: unknown): HistoryRestore {
  return restoreUpgradedHistory(scene, paired, (data) => isEarlierLabel(data) || isEarlierLink(data));
}
