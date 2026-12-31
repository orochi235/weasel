---
"@weasel-js/svg": patch
---

`parseSvg` reads a deeply nested SVG in a browser instead of running out of stack. Elements nested more than 256 deep, rather than 512, are left undrawn with a warning, and metadata nested that deep is dropped.

<!-- entry: fix data -->
