---
"@weasel-js/editor": patch
---

`openSessionRecords` removes nothing from `fallback` when one of the session's entries there cannot be read. A newer session with an unreadable entry stays in `fallback`, and the call resolves `undefined`.

<!-- entry: fix -->
