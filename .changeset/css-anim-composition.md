---
'@weasel-js/svg': minor
---

`parseSvg` carries `animation-composition: add` and `accumulate` onto an element's own value, for numeric properties and `transform`.

An animation that composites onto another animation of the same property still replaces it, with a warning: a clip cannot stack two tracks on one target by addition.

<!-- entry: new -->
