---
"@weasel-js/editor": patch
---

A session keeps its undo stack and document settings when only its scene reaches the new storage. `openSessionRecords` resolves `undefined`, leaving the whole session in `fallback`, and finishes the move the next time it opens.

<!-- entry: rank=10 fix -->
