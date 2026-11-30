---
'@weasel-js/core': patch
---

`watchThemeOf`, and the canvas chrome colors it drives, follow the element when it is replaced or moved under other ancestors, such as when `SceneCanvas` toggles `worker`.

<!-- entry: fix -->
