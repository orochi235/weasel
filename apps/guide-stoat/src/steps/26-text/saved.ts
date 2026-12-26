import { withDerivedLinks } from '../25-followers/savedLinks';
import { withTextLabels } from './label';

/** A saved scene from any earlier chapter, as this one draws it: its links made followers of their boxes (Chapter
 *  25's form), and its labels text nodes (this chapter's). A scene of this chapter's own comes back as it was. */
export function upgradeSaved<TSaved extends Parameters<typeof withDerivedLinks>[0]>(saved: TSaved): TSaved {
  return withTextLabels(withDerivedLinks(saved));
}
