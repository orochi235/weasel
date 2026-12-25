---
'@weasel-js/audio': patch
---

A worklet voice cut by another starting on the same frame, before it made a sound, reports `onDrop('stopped')` rather than `onDone`, as a node voice does.

<!-- entry: fix -->
