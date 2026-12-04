---
'@weasel-js/ui': patch
---

`<DetailList columns="auto">` inside a content-sized parent, such as a popover or `inline-block`, keeps its content's width. It no longer collapses to zero width.

<!-- entry: rank=0 fix visual -->
