---
'@weasel-js/ui': patch
---

`ToggleChips` and `CheckboxGroup` keep items valued `1` and `'1'` apart when the items change. React no longer sees two children with one key.

<!-- entry: fix -->
