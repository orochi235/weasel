---
'@weasel-js/icons-plugin': patch
---

An `icons.gen` module compiled to JavaScript has its namespace read whatever its compiler named the `scopedIcon` call, or else from the table beside it, so its `icon()` calls are rewritten.

<!-- entry: fix -->
