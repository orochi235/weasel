---
'@weasel-js/gestures': minor
---

`matchKeystrokeModifiers` matches a keystroke's modifiers as every key binding does, leaving a modifier key's own flag out on its own keydown

`matchSpec` and routing's `matchesKeyBinding` both use it, so a hand-written key handler can match the same way.

<!-- entry: api -->
