---
'@weasel-js/renderer': patch
---

`warmPaintKinds` resolves once a kind is registered directly, even while its loader's import still hangs

When one kind fails to load, the warm-up rejects and stops listening for the others.

<!-- entry: fix -->
