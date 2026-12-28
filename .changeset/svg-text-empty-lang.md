---
'@weasel-js/svg': patch
---

An empty `xml:lang` or `lang` on an imported `<tspan>` clears the language around it. `text-transform` then stops using that language's casing, and `serializeSvg` writes the empty one back.

<!-- entry: fix visual -->
