---
'@weasel-js/svg': major
---

`width: auto` in the root `<svg>`'s style leaves that side to the view box

A root whose `style` set `width` or `height` to `auto` (or `initial`, `unset`, `inherit`) was sized by its `width` or
`height` attribute instead, as if nothing were declared, so its media queries read the wrong viewport. The
declaration wins over the attribute in CSS and leaves the side unsized, so the view box's aspect ratio or the 300 by
150 default now fills it.

<!-- entry: fix data -->
