---
'@weasel-js/react': minor
---

`useListenOn(ref, attach, key?)` attaches listeners to the element a ref holds and moves them when that element is replaced, appears late, or `key` changes.

`attach` receives the element and returns its teardown; pass `null` to detach. It moved here from inside `@weasel-js/ui`, which now imports it.

<!-- entry: api -->
