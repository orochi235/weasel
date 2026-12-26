---
'@weasel-js/replay': major
---

A recording's baseline can carry its undo stack, so an Undo the recording holds reaches edits made before it began.

`RecordingBaseline.history` is optional and in the host's form. `deserializeRecording` refuses a file whose `history`
is not an object, where it used to ignore the field:

```ts
const baseline: RecordingBaseline<View> = { version: 2, scene, view, history: pairHistory(scene, { keepSessionOnly: true }) };
```

<!-- entry: breaking api data -->
