---
'@weasel-js/svg': minor
---

Declared namespace metadata keeps text between child elements, and the order of sibling elements, through `parseSvg` and `serializeSvg`.

`NamespacedElement` and each `NamespaceMeta` bucket gain an optional `content`, the element's text pieces and child references (`{ text }` or `{ child, index }`, exported as `NamespacedContent`) in document order. `parseSvg` sets it only where grouping by name would lose the order, and `serializeSvg` follows it when present; readers by tag keep working.

<!-- entry: fix api data -->
