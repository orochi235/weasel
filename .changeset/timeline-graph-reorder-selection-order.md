---
'@weasel-js/ui': patch
---

A `Timeline` graph-mode drag or arrow step that moves a key past its neighbor reports the key's new index to `onSelectionChange` only with the edit that moves it, never ahead of `onChange` against the old keys.

<!-- entry: fix -->
