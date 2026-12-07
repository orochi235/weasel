---
'@weasel-js/routing': patch
---

`resolveOnly`, `resolveAll` and `explain` no longer predict an ongoing action bound to a hover or a `pointerDown` press, which dispatch refuses as misbound; a hover predicts the action after it.

<!-- entry: fix -->
