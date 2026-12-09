---
'@weasel-js/forge': patch
---

A native story file no longer lists an export made by calling an async function or a generator as a story, since the export is a promise or an iterator.

<!-- entry: fix -->
