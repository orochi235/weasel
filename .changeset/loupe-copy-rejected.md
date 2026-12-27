---
"@weasel-js/loupe": patch
---

`loupe.copy` calls `refused` when the clipboard write throws or rejects, as it does when the write answers `false`.

<!-- entry: fix -->
