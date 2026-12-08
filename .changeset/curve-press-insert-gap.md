---
"@weasel-js/ui": patch
---

A press on the curve of a `FunctionLayer` with `constrain: 'function'` adds an anchor anywhere at least the layer's anchor gap from its neighbors, as a click in empty space does, rather than grabbing a neighbor up to twice that gap away.

<!-- entry: fix -->
