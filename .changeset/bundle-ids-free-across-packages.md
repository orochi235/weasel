---
'@weasel-js/prefs': patch
'@weasel-js/prefs-editor': patch
---

The Bundles editor keys a new or renamed bundle so its id is free in every package, numbering the key where another package's bundle holds it, and marks any two bundles that still share an id.

`freeBundleKey` gives such a key, and `BundleProblem` gains `sameId`, the sentence saying which package holds the id too.

<!-- entry: fix api -->
