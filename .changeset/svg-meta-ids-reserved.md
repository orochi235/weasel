---
'@weasel-js/svg': patch
---

`serializeSvg` gives gradients, patterns, clips, and markers ids that no kept metadata element's `id` or `xml:id` already holds, so an exported document never repeats an id.

<!-- entry: fix data -->
