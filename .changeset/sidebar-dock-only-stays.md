---
'@weasel-js/labkit': patch
---

A sidebar section declared `undockable: false` stays beside its trial, even when `ctx.undockPanel` asks for it or a saved lab had it torn out.

A section pinned after it was torn out returns to its workspace panel once it may undock again.

<!-- entry: fix -->
