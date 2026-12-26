---
"@weasel-js/core": patch
---

Calling the detach that `KeyState.attach` returned a second time does nothing, so keys held through another attachment stay down.

<!-- entry: fix -->
