---
"@weasel-js/renderer": patch
---

A mesh patch collapsed onto a line or a curve no longer blurs the patches that still have area.

`meshBounds` leaves it out, and `meshBounds` and `bakeMesh` return `null` when every patch is collapsed.

<!-- entry: fix visual -->
