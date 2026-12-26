---
'@weasel-js/audio': patch
---

A node noise hit starts its loop on a whole sample, the same sample the worklet starts on for the same `random` value, so identical hits keep the same loudness.

<!-- entry: fix -->
