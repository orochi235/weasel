---
'@weasel-js/prefs': patch
---

The Bundles export records a bundle whose members changed order as an `order` change listing its members in their new order, so a reorder alone no longer exports nothing.

`BundleChange` gains `{ op: 'order'; kind: 'bundle'; id; members }`, each member as `memberKey` gives it.

<!-- entry: fix api data -->
