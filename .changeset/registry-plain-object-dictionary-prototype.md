---
'@weasel-js/registry': patch
---

`isPlainObject` rejects an object whose prototype is a null-prototype dictionary holding entries named `hasOwnProperty` and `isPrototypeOf`, so `deepEqual` no longer treats such objects as plain.

<!-- entry: fix -->
