---
'@weasel-js/audio': patch
---

Closing a running context ends an insert or graph crossfade's wait at once, so `settled()` and the cleanup behind it no longer sit out the fade's length in wall time.

<!-- entry: fix -->
