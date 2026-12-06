---
'@weasel-js/svg': patch
---

Each `<animateTransform>` of an imported SVG stacks on its own: a replacing animation replaces and a later additive one of the same type adds onto it. An element's second and later animation of one type moves under `<id>.transform.<type>.<n>`.

<!-- entry: fix data -->
