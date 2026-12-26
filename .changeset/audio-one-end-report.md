---
'@weasel-js/audio': patch
---

Every voice reports exactly one of `onDone` or `onDrop`: a worklet note stopped before its first sample, a node voice stolen at its own start, and a still-buffering stream stopped with a fade each report `onDrop('stopped')` instead of nothing or `onDone`.

<!-- entry: fix -->
