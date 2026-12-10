---
'@weasel-js/ui': patch
---

A `Button`, and any field slot, given a fragment that renders nothing, such as `<>{showLabel && 'Add'}</>` while `showLabel` is false, lays out no label for it.

<!-- entry: fix visual -->
