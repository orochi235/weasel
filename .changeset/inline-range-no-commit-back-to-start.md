---
'@weasel-js/ui': patch
---

`InlineRange` calls no `onValueChange` for a drag back to the step its thumb began on when its `value` lies between steps.

<!-- entry: fix -->
