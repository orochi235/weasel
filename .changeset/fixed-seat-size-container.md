---
'@weasel-js/gestures': patch
---

A drag ghost inside a size query container (`container-type: inline-size`) lands under the pointer in every browser, rather than offset by the container's position where the container does not hold fixed boxes.

<!-- entry: fix -->
