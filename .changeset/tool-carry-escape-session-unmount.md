---
"@weasel-js/ui": patch
---

A `ToolPalette` removed after Escape backs out of a carry, before the pointer is released, leaves no listener behind to swallow a later click.

<!-- entry: fix -->
