---
'@weasel-js/ui': patch
---

`<DetailList columns="auto">` keeps its content's width inside a parent sized by its content, such as a popover, an `inline-block` or an `auto` grid track, instead of collapsing to zero width.

<!-- entry: rank=0 fix visual -->
