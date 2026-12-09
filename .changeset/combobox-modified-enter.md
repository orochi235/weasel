---
'@weasel-js/ui': patch
---

A `ComboBox` commits typed text only on a plain Enter, as React Aria does: Ctrl+Enter, Shift+Enter, and a held-down Enter's repeats call no `onCommit`.

<!-- entry: fix -->
