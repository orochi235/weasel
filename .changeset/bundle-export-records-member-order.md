---
'@weasel-js/prefs': minor
---

The Bundles export records a change in the order of a bundle's members.

`BundleChange` gains `{ op: 'order'; kind: 'bundle'; id; members }`, each member as `memberKey` gives it.

<!-- entry: fix api data -->
