---
'@weasel-js/core': patch
---

A change to `useEditingSession`'s `readOnly` reaches the session before any child's layout effect in that commit, so a write there is refused or allowed as the new value says

<!-- entry: fix -->
