---
'@weasel-js/gestures': patch
---

A drag ghost inside a size query container lands under the pointer in every browser. It was offset by the container's position where the container holds no fixed boxes.

<!-- entry: fix -->
