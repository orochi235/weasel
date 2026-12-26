---
"@weasel-js/ui": patch
---

A `Bar` treats every node React draws nothing for (`false`, `''`, empty arrays and fragments) as nothing: an `icon={cond && …}` that is false keeps the field's or button's name, and an empty-string child takes no cell.

<!-- entry: fix -->
