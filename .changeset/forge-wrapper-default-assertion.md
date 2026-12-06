---
'@weasel-js/forge': patch
---

A helper that default-exports forge's `meta` through a type assertion (`export default (meta as typeof meta)`) is recognized as `meta`, so a story calling it gets the title it passes.

<!-- entry: fix -->
