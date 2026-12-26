---
'@weasel-js/audio': major
---

An insert chain's `settled()` no longer waits on a bypass crossfade that a later bypass or a removal during a suspension erased, so it resolves without a resume.

<!-- entry: breaking fix -->
