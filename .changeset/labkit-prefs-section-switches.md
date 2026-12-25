---
'@weasel-js/labkit': patch
---

`f.prefs` lands a section's `enableIf` as prefs judges it: an outer section's switch in a nested section stays live, and a switch inside a union disables the variant's other fields.

<!-- entry: fix -->
