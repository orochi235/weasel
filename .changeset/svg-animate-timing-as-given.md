---
'@weasel-js/svg': patch
'@weasel-js/lottie': patch
---

Animated SVG and Lottie export time a pass from the clip as given: a refused track no longer shortens it, a clip whose duration is null plays once to its last key, and a trim edge that starts after the pass leaves the node's own trim in place.

<!-- entry: fix data -->
