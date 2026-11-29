---
'@weasel-js/core': patch
---

`watchThemeOf` started before its element mounts hears theme changes on the element's ancestors once it does, so an entered group's frame follows a theme scoped to the canvas's container.

<!-- entry: fix -->
