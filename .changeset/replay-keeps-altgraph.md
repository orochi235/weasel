---
'@weasel-js/replay': minor
---

A keystroke typed with AltGr replays with AltGr held, so a binding that reads `getModifierState('AltGraph')` sees the typed character rather than a Ctrl+Alt chord.

A recording keeps AltGr in its modifier bitmask as the new `MOD_ALTGRAPH`, and `decodeModifiers` answers it as `modifierAltGraph`. A recording made before this replays as it did.

<!-- entry: fix api data -->
