---
"@weasel-js/audio": patch
---

Disposing a bus whose insert fade is short enough to end at once (under a microsecond) cancels the crossfade it started next, rather than leaving that crossfade's timer to fire on links already torn down.

<!-- entry: rank=-5 fix -->
