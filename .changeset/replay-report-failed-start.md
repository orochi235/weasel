---
'@weasel-js/replay': minor
---

A recording whose baseline snapshot throws is reported through `RecordingHost.failed` with `'record'`, and stays idle.

A host's `failed` callback can now receive `'record'` beside `'play'` and `'save'`.

<!-- entry: fix api -->
