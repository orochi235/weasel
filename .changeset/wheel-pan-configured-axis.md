---
"@weasel-js/core": patch
---

`createViewportWheelPanAction({ axis })` holds every invocation to its axis, `registry.trigger` and a consumer's own bindings included, not only its default bindings.

<!-- entry: fix -->
