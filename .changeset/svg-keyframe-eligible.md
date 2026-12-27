---
'@weasel-js/svg': patch
---

A CSS animation read by `parseSvg` leaves alone a property an `!important` declaration sets. It also passes over an attribute that is no CSS property of the element, such as a line's `x2`.

<!-- entry: fix visual -->
