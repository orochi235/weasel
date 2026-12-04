---
'@weasel-js/ui': patch
---

A `Dialog` in a contained portal no longer pulls focus back from the page outside its container, so a text field there can be typed into while the dialog is open; Tab and Shift+Tab still cycle inside the dialog.

<!-- entry: rank=0 fix -->
