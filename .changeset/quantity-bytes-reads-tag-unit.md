---
'@weasel-js/quantity': patch
---

A `bytes` display counts a value tagged in a byte unit in that unit, so `qty(1_500_000, bytes()).to('MB', system)` still shows, speaks, and reads `1.5 MB`.

<!-- entry: fix -->
