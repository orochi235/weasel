---
'@weasel-js/ui': patch
---

`ToggleChips` and `CheckboxGroup` keep an item valued `1` and one valued `'1'` apart when the items change, rather than giving React two children with one key.

<!-- entry: fix -->
