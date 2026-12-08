---
'@weasel-js/ui': patch
---

Resetting a form restores a `Select`'s `defaultSelectedKey`, even one that mounted `mixed`, and clears one that started blank without calling `onSelectionChange` with `null`.

<!-- entry: fix -->
