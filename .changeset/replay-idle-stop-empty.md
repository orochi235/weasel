---
'@weasel-js/replay': patch
---

`InputRecorder.stop()` while not recording returns an empty recording, not the last one's scene, viewport, and profile.

<!-- entry: fix -->
