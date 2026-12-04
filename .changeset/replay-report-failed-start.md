---
'@weasel-js/replay': minor
---

A recording session whose baseline snapshot throws reports it through `RecordingHost.failed` with `during: 'record'`, and stays idle, rather than rejecting `toggle()` with nothing shown to the user.

A host's `failed` callback can now receive `'record'` beside `'play'` and `'save'`.

<!-- entry: fix api -->
