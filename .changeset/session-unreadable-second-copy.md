---
'@weasel-js/editor': patch
---

A second session entry `readStored` cannot read is kept under `<key>:unreadable:2` (then `:3` and on) beside the copy already under `<key>:unreadable`, rather than over it, and `isUnreadableKey` answers true for those keys too.

<!-- entry: fix -->
