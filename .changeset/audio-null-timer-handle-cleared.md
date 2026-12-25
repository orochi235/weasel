---
'@weasel-js/audio': patch
---

A custom `setTimer` may return `null` as a handle: a canceled wait on the audio clock still passes it to `clearTimer`.

<!-- entry: fix -->
