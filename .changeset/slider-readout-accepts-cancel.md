---
'@weasel-js/ui': patch
---

A `PropertyField` slider's typed readout reads the units `accepts` lists and reports an abandoned edit to `onCancel`.

An edit is abandoned by Escape, or by text that reads as no number.

<!-- entry: fix -->
