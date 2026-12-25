---
'@weasel-js/audio': patch
---

A score's `state()` and `onBar` hand out copies, so editing a reported mood, bar, cue or parameter changes neither the score's mood nor the bars it plays next.

<!-- entry: fix -->
