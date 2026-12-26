---
'@weasel-js/theme': minor
---

`finalSolidHex(tokens, name)` from `@weasel-js/theme/engine` reads the solid color a derived token ends on, as derive measures contrast

It follows aliases and returns the hex, or undefined when the chain ends on something translucent, on a non-color, or on a name `tokens` lacks. An alpha of 1 counts as opaque.

<!-- entry: new api -->
