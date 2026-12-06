---
'@weasel-js/prefs': patch
'@weasel-js/prefs-editor': patch
---

The Bundles editor refuses a drop the export cannot read, such as a bundle at the tree's root or a tool or action outside a bundle, rather than showing it and leaving it out of the export.

`editAsset` refuses such an edit to a Bundles asset, `bundleTakes` says what a Bundles tree takes where, and `StructurePane` takes a `fits` rule for a tree's own shape.

<!-- entry: fix api -->
