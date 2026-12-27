---
"@weasel-js/renderer": patch
---

The WebGL test recorder keeps a program deleted while in use, with its inputs and uniform locations, until another program is used.

<!-- entry: fix -->
