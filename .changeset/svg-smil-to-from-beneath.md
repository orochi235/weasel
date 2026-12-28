---
'@weasel-js/svg': patch
---

An imported SMIL animation with only a `to` runs from what the animation beneath it shows

It ran from the attribute's own value, with a warning. A path, a dash pattern, or an `<animateMotion>` still does.

<!-- entry: fix behavior -->
