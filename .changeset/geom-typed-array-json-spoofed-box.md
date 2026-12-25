---
'@weasel-js/geom': patch
---

`tagTypedArrays` and `typedArrayReplacer` copy an object whose string tag is `Number`, `String`, `Boolean`, or `BigInt` by its keys, as `JSON.stringify` does, rather than writing it as a boxed primitive.

<!-- entry: fix data -->
