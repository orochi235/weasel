---
"@weasel-js/core": patch
---

A `LocatePointer` that answers `null` clears the point its pointer last published, so paste-at-pointer never uses a place the pointer has left.

<!-- entry: fix -->
