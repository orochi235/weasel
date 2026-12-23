---
'@weasel-js/devtools': patch
---

The page accepts a `set-overlays` request whose flags include `undefined`, which the overlays type allows, and leaves those flags as they were.

<!-- entry: fix -->
