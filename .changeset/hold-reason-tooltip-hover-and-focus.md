---
'@weasel-js/ui': patch
---

A held control's reason tooltip stays open while either the pointer or focus is on the control, rather than closing when one of them leaves while the other stays. It opens at once on a control that already has focus when it becomes held, and a reason that changes while the control keeps focus shows in place of the old one rather than closing the tooltip.

<!-- entry: fix -->
