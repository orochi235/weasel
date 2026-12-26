---
'@weasel-js/editing': patch
---

An insert behavior that moves the start hands the next behavior an end turned about it, and leaves a target-held end alone

When a behavior moves an insert's start, an end no behavior has claimed is snapped again about the new start before the next behavior is asked, so each sees a shape that can appear. An end a snap target holds stays where the target put it.

<!-- entry: fix -->
