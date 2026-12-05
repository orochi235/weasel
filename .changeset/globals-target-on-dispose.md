---
'@weasel-js/forge': patch
---

A globals target gains `onDispose(undo)`, run when forge is done with the target, so a setup's `applyGlobals` can take back what it did to the host itself. The bundled workshop setup removes a closed trial's theme attributes and stops following the OS color scheme for it there.

<!-- entry: fix -->
