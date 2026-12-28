---
'@weasel-js/svg': patch
---

An imported SVG text's `x`, `y`, `dx`, `dy`, and `rotate` lists count only the characters SVG's white space handling keeps.

A list over collapsing white space used to be cut to its first value with a warning, and is now read whole. Space that `xml:space="preserve"` keeps at the start of a text places the text, and a space a later line opens with is kept, as browsers draw it.

<!-- entry: fix visual data -->
