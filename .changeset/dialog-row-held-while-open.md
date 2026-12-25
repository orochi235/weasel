---
'@weasel-js/ui': patch
---

A `DialogRow` disabled while its dialog is open keeps the dialog open with its body inert and Done disabled, and every way out closes it as a cancel

Cancel, the close button, Escape, a press outside, and the body's `close` call `onCancel` where given, and never `onDone`, while the row is disabled by its own prop or a `Disabled` scope around it.

<!-- entry: fix -->
