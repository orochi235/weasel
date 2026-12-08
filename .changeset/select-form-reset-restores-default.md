---
'@weasel-js/ui': patch
---

Resetting a form restores a `Select`'s `defaultSelectedKey`, even one that mounted `mixed`. One that started blank is cleared without calling `onSelectionChange` with `null`.

<!-- entry: fix -->
