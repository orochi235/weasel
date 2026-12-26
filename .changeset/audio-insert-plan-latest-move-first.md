---
'@weasel-js/audio': patch
---

When several insert slots are moved while a crossfade is in flight, the most recently moved effect drops out first, as the slot policy says.

<!-- entry: fix -->
