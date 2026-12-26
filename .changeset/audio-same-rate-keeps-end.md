---
'@weasel-js/audio': major
---

Reapplying a one-shot voice's current rate or detune mid-play keeps its known end, so a later voice on a full bus no longer steals it and `activeVoices` stops counting it at its end.

<!-- entry: fix -->
