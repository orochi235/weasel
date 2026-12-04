---
'@weasel-js/ui': patch
---

`useAsyncOptions` now reports a load rejected with `undefined` or `null` as an `Error`, so a `ComboBox` shows its `errorLabel` rather than "No matches".

<!-- entry: fix -->
