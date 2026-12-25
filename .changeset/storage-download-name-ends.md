---
'@weasel-js/storage': patch
---

`downloadBlob` saves a name starting with a dot or a space with a `-` in its place, an empty name as `download`, and a `~` or an invisible format character as `-`, so every browser saves the same name.

<!-- entry: fix -->
