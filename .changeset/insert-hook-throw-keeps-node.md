---
'@weasel-js/editing': patch
---

An insert whose factory's `inserted` hook throws keeps the new node selected and reports the error

The node went in, so the `insert` dep still answers its id and logs the hook's error with `console.error`.

<!-- entry: fix -->
