---
'@weasel-js/ui': patch
---

A `Tooltip` or `Callout` given an `anchorRect` with a NaN coordinate renders, rather than throwing React's too-many-re-renders error.

<!-- entry: fix -->
