---
'@weasel-js/forge': patch
---

A native story file that imports or re-exports a story reads that story's `isolate`, `viewport`, and `tags` from its declaration, so the workshop mounts it in its own document and forgeTest skips it as the loader would.

<!-- entry: fix -->
