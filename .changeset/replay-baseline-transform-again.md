---
'@weasel-js/replay': minor
---

A recording's baseline can carry what Transform Again would repeat, so a recorded repeat does what it did when recorded

`RecordingBaseline.transformAgain` holds core's `TransformMemory` as `RecordedTransformMemory`, or `null` for nothing; `deserializeRecording` checks its shape. Absent, as in older files, a replay keeps the host's. WeaselDraw records and restores it.

<!-- entry: new api data -->
