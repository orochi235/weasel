---
'@weasel-js/audio': major
---

`AudioEngine.context`'s docs say what the engine does on a closed context (plays are dropped and `schedule` drops its callback) instead of claiming every call throws.

<!-- entry: fix -->
