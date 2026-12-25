---
'@weasel-js/text-shaping': patch
---

A closing bracket after a paragraph break no longer takes the script and direction of an unmatched opening bracket in the paragraph before, so the `)` of `abc (hello\nשלום)` is shaped right to left and mirrored with the Hebrew.

<!-- entry: fix visual -->
