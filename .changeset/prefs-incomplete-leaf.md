---
'@weasel-js/prefs-schema': minor
'@weasel-js/prefs': minor
'@weasel-js/ui': patch
'@weasel-js/routing': patch
'@weasel-js/labkit': patch
---

A preference declared without a field its kind needs, such as a `union` with no `variants`, draws as a placeholder naming the field, and its store warns.

`prefLeafLacks(leaf)` names the missing field. `prefChildrenOf` and `prefVariantsOf` read an object's fields and a union's variants, and answer none for a leaf that lacks them.

<!-- entry: fix api -->
