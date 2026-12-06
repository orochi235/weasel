---
'@weasel-js/replay': patch
---

`deserializeRecording` refuses a recording whose event has no position, no key, no target, or a field of the wrong type, naming the event and what is wrong with it, rather than replaying it at the canvas origin.

<!-- entry: fix -->
