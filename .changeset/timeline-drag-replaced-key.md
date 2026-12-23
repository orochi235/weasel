---
'@weasel-js/ui': patch
---

A `Timeline` key drag ends with `onCancel`, changing nothing, once another key or a track with another target takes the dragged one's place.

An owner that copies what it is sent may still clamp the dragged time or change the key's value while the drag runs.

<!-- entry: fix -->
