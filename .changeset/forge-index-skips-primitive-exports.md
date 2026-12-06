---
'@weasel-js/forge': patch
---

A CSF file's export written as a number, string, boolean, `null`, or `undefined` (`export const DefaultCount = 3`) is no longer listed as a story, since the loader skips it.

<!-- entry: fix -->
