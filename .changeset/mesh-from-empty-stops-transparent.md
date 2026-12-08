---
'@weasel-js/renderer': patch
---

Converting a gradient with no stops to a mesh gives a transparent mesh, as the gradient itself paints, instead of an opaque black one.

<!-- entry: fix visual -->
