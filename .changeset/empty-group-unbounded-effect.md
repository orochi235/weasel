---
'@weasel-js/renderer': patch
---

A group that draws nothing but runs an effect without a `reach` is no longer culled, so a generator pass in an empty group paints.

<!-- entry: fix visual -->
