---
'@weasel-js/audio': patch
---

Linear spatial rolloff reads a `rolloffFactor` above 1 as 1, as a `PannerNode` does, so gain reaches its floor at `maxDistance` rather than before it.

<!-- entry: fix -->
