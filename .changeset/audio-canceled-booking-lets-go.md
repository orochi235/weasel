---
'@weasel-js/audio': patch
---

A worklet voice canceled before it starts is let go at once, rather than kept until the audio thread confirms it, which a suspended context never does.

<!-- entry: fix -->
