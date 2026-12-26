---
'@weasel-js/audio': patch
---

A stream that could not start (its element refused to play or errored before playback began) reports `onDrop('failed')` and never `onDone`; one stopped or paused before playback began reports `onDrop('stopped')`.

<!-- entry: fix -->
