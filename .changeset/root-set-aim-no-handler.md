---
"@weasel-js/core": patch
---

`setAim(null, …)` returns `false` on a `<SceneCanvas>` whose `view` is controlled with no `onViewChange`, and its `setView` warning says the value was ignored

It returned `true` and the warning said the value was forwarded, though nothing heard it.

<!-- entry: fix -->
