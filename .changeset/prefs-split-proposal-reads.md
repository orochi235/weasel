---
'@weasel-js/prefs': patch
---

A closed scope whose proposed value is itself split by a second selector reads each option's value before the first write, and subscribers hear it change with that selector.

<!-- entry: fix -->
