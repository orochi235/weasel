---
'@weasel-js/core': patch
---

The `nodeShapeEntries` docs list painters in the order they are really tried.

High painters come first, then the kit built-ins, normal painters, and the path-pose and rect fallbacks.

<!-- entry: rank=-5 fix -->
