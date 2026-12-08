---
'@weasel-js/routing': patch
---

Removing the last canvas on a registry hands its keys back even while an app-wide dispatcher with no canvas stays mounted on that registry, so a `yieldKeys` dispatcher hears keys again.

<!-- entry: fix -->
