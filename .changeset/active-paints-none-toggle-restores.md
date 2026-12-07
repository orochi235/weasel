---
'@weasel-js/editing': patch
---

Toggling a paint to none and back (`color.toggleNone`, `/`) restores the paint it had, rather than the default white fill or black stroke; a paint that was already none when toggled still takes its default.

<!-- entry: fix behavior -->
