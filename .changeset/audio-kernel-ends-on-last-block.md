---
'@weasel-js/audio': patch
---

`VoiceKernel.render` returns false on the block that held a voice's last sample, so a worklet voice ending on a block boundary reports its end, and `onDone`, a render quantum sooner.

<!-- entry: fix -->
