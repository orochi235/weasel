---
'@weasel-js/routing': patch
'@weasel-js/prefs': patch
---

No two actions' variants share an entry key, even where an action id or a variant key holds a colon.

In `ActionItem.key`, a `:` in the variant's key is now written `~1` and a `~` is written `~0`. A saved menu, bar order, or pref that names such a variant has to be written the new way: `doc:align~1left` for variant `align:left` of `doc`. Every other key is unchanged.

<!-- entry: fix data -->
