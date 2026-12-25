---
'@weasel-js/audio': patch
---

Restreaming a media element that has just reached its end keeps playing, where an end event left over from the earlier playback could stop it.

<!-- entry: fix -->
