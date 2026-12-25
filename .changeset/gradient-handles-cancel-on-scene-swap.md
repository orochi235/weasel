---
'@weasel-js/ui-canvas': patch
---

`SceneGradientHandles` cancels a held drag when its scene or actions registry is replaced, even under the same node id, rather than committing it or writing into the new document.

<!-- entry: fix -->
