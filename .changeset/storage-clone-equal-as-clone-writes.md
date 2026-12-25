---
'@weasel-js/storage': patch
---

`cloneEqual` and `cloneEqualNow` match a value with its structured clone when it is a class instance with a string tag of its own or an error with a custom name, and answer false rather than throwing for a detached buffer.

<!-- entry: fix -->
