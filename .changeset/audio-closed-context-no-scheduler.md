---
'@weasel-js/audio': patch
---

An engine on a closed `AudioContext`, or whose context closes later, stops waking its scheduler, since nothing it books can play.

<!-- entry: fix -->
