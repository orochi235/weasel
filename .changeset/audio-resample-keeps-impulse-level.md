---
'@weasel-js/audio': patch
---

A reverb impulse at another sample rate than its context keeps its level when resampled, even a short one or one loudest on its first frame.

<!-- entry: fix -->
