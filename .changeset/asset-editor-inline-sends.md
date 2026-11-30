---
'@weasel-js/prefs-editor': patch
---

`AssetEditor` calls `onChangedAssets` only when the changed assets do change, even with a `sends` written inline.

<!-- entry: fix -->
