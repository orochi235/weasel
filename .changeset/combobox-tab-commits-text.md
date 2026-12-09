---
'@weasel-js/ui': patch
---

With `allowsCustomValue`, Tab out of a `ComboBox` whose list is open and has no row highlighted calls `onCommit` with the typed text, as Enter does.

<!-- entry: fix -->
