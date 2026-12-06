---
'@weasel-js/replay': minor
---

A recording baseline can name the tool that was active when recording began, as `RecordingBaseline.tool`, so a host's `restore` can make it active again before the first event replays.

`deserializeRecording` reads the field when it is a string and refuses a file where it is anything else. A baseline without it replays under whatever tool is active, as before.

<!-- entry: fix api data -->
