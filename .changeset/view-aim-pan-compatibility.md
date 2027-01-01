---
"@weasel-js/core": major
"@weasel-js/kernel3d": major
---

View-marker drags preserve external camera changes and respect live writability.

Custom `ViewAim` implementations must provide `sameViewAfterPan(other)` to identify the same view when only its pan has changed.

<!-- entry: breaking api -->
