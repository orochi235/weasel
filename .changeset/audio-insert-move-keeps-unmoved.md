---
'@weasel-js/audio': patch
---

Moving insert effects takes out only the effects that moved, so an effect nobody moved keeps sounding even when several moves are queued during one crossfade.

<!-- entry: fix -->
