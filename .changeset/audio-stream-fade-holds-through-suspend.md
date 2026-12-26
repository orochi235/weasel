---
'@weasel-js/audio': patch
---

A stream's fade-out or steal waits on the audio clock through a suspension, ending early only when the context closes, and a withdrawn steal leaves nothing waiting on the stream.

<!-- entry: fix -->
