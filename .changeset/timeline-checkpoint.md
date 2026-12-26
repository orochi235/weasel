---
'@weasel-js/animator': minor
---

A timeline can take a checkpoint of its whole position and be put back at it

`handle.checkpoint()` answers a function that restores the playhead, the lap it is in and the laps it has left, whether it had finished, and how far its events had fired, so a run of seeks can each start from the same place and leave nothing changed.

<!-- entry: api new -->
