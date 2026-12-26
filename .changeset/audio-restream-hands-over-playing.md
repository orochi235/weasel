---
'@weasel-js/audio': major
---

Streaming an element that is already streaming hands it to the new voice without pausing it, so a restream whose `play()` the browser refuses leaves the element playing under the new voice instead of silencing it.

<!-- entry: fix -->
