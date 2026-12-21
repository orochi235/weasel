---
'@weasel-js/core': patch
'@weasel-js/routing': patch
---

A canvas with no mode registry checks an action's `eligible` rule against its selection, hover and other state, and allows every capability.

An action bound with `eligible: { selection: { atLeast: 1 } }` is now refused with nothing selected, as the same rule hides chrome. `DEFAULT_ALLOWED_CAPABILITIES` permits every tag rather than normal mode's set, so anchor and text editing stay available without modes.

<!-- entry: fix behavior -->
