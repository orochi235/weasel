---
"@weasel-js/prefs": major
"@weasel-js/ui": patch
---

Preference forms show origin and reset notes even when layers share a display label.

Read the display label from `PrefLayerRow.from.label` or `afterReset.from.label`. Each origin now also includes its layer name in `layer`.

<!-- entry: rank=10 breaking fix -->
