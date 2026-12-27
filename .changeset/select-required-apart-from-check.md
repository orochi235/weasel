---
'@weasel-js/ui': patch
---

A required `Select` blocks its form's submit only while the user can answer it, and stays marked required whatever is chosen

A disabled or read-only one no longer blocks a submit, and one whose chosen `''` option has left the list does.

<!-- entry: fix behavior -->
