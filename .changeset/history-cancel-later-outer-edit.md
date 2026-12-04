---
'@weasel-js/history': patch
---

`Journal.cancel` now undoes an edit the journal made after undoing past a suspended inner journal's edit before cancelling that inner journal, rather than after it.

<!-- entry: fix -->
