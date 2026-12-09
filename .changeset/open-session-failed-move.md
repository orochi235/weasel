---
'@weasel-js/editor': patch
---

`openSessionRecords` resolves `undefined`, leaving the session where it was, when a newer session in `fallback` fails to move into `storage`, so the app opens that newer session rather than the older one `storage` still holds.

<!-- entry: fix behavior -->
