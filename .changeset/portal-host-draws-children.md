---
'@weasel-js/gestures': patch
---

`nearestPortalHost` and `fixedSeat` pass over a themed canvas, SVG, or other element that draws no HTML children

A drag ghost, menu, or lens used to be put inside such an element, where the browser never drew it.

<!-- entry: fix -->
