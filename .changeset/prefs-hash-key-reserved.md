---
'@weasel-js/prefs-schema': patch
---

A prefs schema with a leaf, field, or section member keyed with a leading `#` is refused when its leaves are walked, since a section's path in `disabled` and `hidden` begins its step that way.

<!-- entry: fix -->
