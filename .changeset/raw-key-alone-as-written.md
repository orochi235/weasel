---
'@weasel-js/geom': patch
---

An object whose only key `JSON.stringify` writes is `__raw`, its other keys `undefined` or functions, reads back as itself after `tagTypedArrays` or `typedArrayReplacer`, rather than as its `__raw` value.

<!-- entry: fix data -->
