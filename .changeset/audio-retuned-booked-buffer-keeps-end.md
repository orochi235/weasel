---
'@weasel-js/audio': patch
---

A booked buffer voice retuned before it starts keeps its end at the new rate, so the voice limit no longer counts it as sounding forever or cuts it for a later voice.

<!-- entry: fix -->
