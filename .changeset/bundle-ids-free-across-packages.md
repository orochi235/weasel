---
'@weasel-js/prefs': minor
'@weasel-js/prefs-editor': minor
---

The Bundles editor keeps a new or renamed bundle's id free across packages, and marks two bundles that share one.

`freeBundleKey` gives such a key, and `BundleProblem` gains `sameId`, the sentence saying which package holds the id too.

<!-- entry: fix api -->
