---
'@weasel-js/replay': minor
---

A recording's baseline can name the editing mode it began in, as `mode: { id, target? }`, and a file holding one reads back

`RecordedMode` is exported for it. A host's `snapshot` fills it in and its `restore` enters that mode before the first event, so gestures recorded in a mode replay in it. A file without a mode reads as before.

<!-- entry: new api data -->
