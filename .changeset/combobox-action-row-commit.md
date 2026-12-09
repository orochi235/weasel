---
'@weasel-js/ui': patch
---

Enter on a `ComboBoxItem` with `onAction` runs its action without also calling the `ComboBox`'s `onCommit`, even when that row's key is the selection.

<!-- entry: fix -->
