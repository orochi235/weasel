---
'@weasel-js/svg': patch
---

`svgClipBinder` leaves the paint a `<use>`'s referenced shape sets for itself alone when a paint around the `<use>` animates, as that shape's own paint takes precedence over what it inherits.

<!-- entry: fix visual -->
