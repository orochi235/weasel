---
'@weasel-js/ui': minor
---

`TokenPanel` takes `onInput`, `onScaleInput`, and `onCancel`, so a scale slider's drag can preview its steps and rule as it goes and commit once at its release, or put them back when it is abandoned.

Given `onInput`, a drag or key step on a scale's slider previews through `onInput` and `onScaleInput`, then calls `onScaleChange` and `onChange` once for what it left changed; Escape or a lost pointer previews the starting values again and calls `onCancel`. Without `onInput`, the slider writes through `onChange` and `onScaleChange` as it goes, as before.

<!-- entry: new api -->
