---
'@weasel-js/audio': patch
---

An analyser tap's `level()` reads float samples, so a quiet signal reads the same level on either side of zero instead of reading as silence on the positive side.

<!-- entry: fix -->
