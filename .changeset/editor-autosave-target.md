---
"@weasel-js/editor": minor
---

Autosave flushes a document's pending save when its target changes.

Pass `target` with the values that identify the document and store. A changed element flushes the previous target before scheduling the next one.

<!-- entry: rank=30 fix api -->
