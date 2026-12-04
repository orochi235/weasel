---
'@weasel-js/replay': patch
---

`InputRecorder.stop()` on a recorder that is not recording returns an empty recording with no baseline, rather than the last recording's scene, viewport, and profile.

<!-- entry: fix -->
