---
'@weasel-js/registry': patch
---

`isPlainObject` and `deepEqual` no longer treat an object inheriting from a null-prototype dictionary as plain. That holds even when the dictionary has entries named `hasOwnProperty` and `isPrototypeOf`.

<!-- entry: fix -->
