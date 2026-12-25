---
'@weasel-js/labkit': patch
---

`f.prefs` lands a section's `enableIf` as prefs judges it: an outer section's switch in a nested section stays live, as does every switch on the way to it through sections each gated by the next, and a switch inside a union disables the variant's other fields.

<!-- entry: fix -->
