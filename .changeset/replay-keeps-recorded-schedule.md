---
'@weasel-js/replay': patch
---

A realtime replay dispatches each event at its recorded time from the start, so slow event handlers no longer make playback fall further behind with every event.

<!-- entry: fix -->
