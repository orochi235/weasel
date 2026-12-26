---
'@weasel-js/svg': patch
---

Media queries and percentages read one viewport when a stylesheet sets the root's font size

A root sized in `em` with its font size set by a stylesheet had media queries evaluated against a viewport sized
from the root's own `style` or attribute, while percentages read the one the stylesheet's size gives, so `50%` and
`(min-width: …)` disagreed. The root's font size is now settled once per document: the rules are read against the
first environment, the root's cascaded size under them, and the rules read again where that size changes the
viewport. A media override still wins for media queries.

<!-- entry: fix data -->
