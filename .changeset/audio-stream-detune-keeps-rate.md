---
'@weasel-js/audio': patch
---

`setDetune` on a stream no longer writes the voice's rate back over a `playbackRate` set on the element itself; it does nothing, as documented.

<!-- entry: fix -->
