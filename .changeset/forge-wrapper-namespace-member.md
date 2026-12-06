---
'@weasel-js/forge': patch
---

A helper that forwards forge's `meta` or `story` off a namespace import (`export const defineMeta = forge.meta`) is recognized as forge's own, so a story calling it is indexed as one calling `meta`.

<!-- entry: fix -->
