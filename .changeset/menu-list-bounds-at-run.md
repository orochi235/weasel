---
'@weasel-js/routing': patch
---

A list's Add and Remove menu rows check `maxItems` and `minItems` against the list as it stands when clicked, so an edit made while the menu was open can no longer push the list past its bounds.

<!-- entry: fix -->
