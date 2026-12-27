---
"@weasel-js/gestures": minor
"@weasel-js/routing": patch
"@weasel-js/ui": patch
---

A held number field stepper stops when its own mouse button comes up, though another button is still down.

`onPointerEnd` and `heldPointers` end such a press too, by the rule `openPointerSession` follows, which `@weasel-js/gestures` now exports as `reportsButtons` and `isMissedRelease`.

<!-- entry: fix api -->
