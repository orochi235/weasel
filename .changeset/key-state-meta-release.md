---
'@weasel-js/core': patch
---

`KeyState` releases the keys Cmd swallowed only on Apple platforms and only once the last Meta key is up, by its keyup or by the next event's flags, so a Windows-key tap no longer drops a held W. Keys that report no `code` (virtual and IME keyboards) are told apart by the key each produced.

<!-- entry: rank=-5 fix -->
