---
'@weasel-js/ui': patch
---

A Button's icon slot clips what overflows it, so a text glyph such as "⌘K" no longer spills into the label

An icon slot stays the size measure reserves. Content wider than one icon, such as a shortcut's keys, belongs in the button's children.

<!-- entry: fix visual -->
