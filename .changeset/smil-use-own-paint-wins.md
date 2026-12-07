---
'@weasel-js/svg': patch
---

`svgClipBinder` leaves a `<use>`'s referenced shape's own paint alone when a paint around the `<use>` animates.

<!-- entry: fix visual -->
