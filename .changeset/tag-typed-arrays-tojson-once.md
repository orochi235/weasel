---
'@weasel-js/geom': patch
---

`tagTypedArrays` calls `toJSON` once, before tagging, as `JSON.stringify` does: a `toJSON` returning its own object no longer overflows the stack.

A typed array with a `toJSON` of its own, a Node `Buffer` say, now saves the same way through `tagTypedArrays` as through `typedArrayReplacer`.

<!-- entry: fix data -->
