---
'@weasel-js/labkit': patch
---

A lab no longer makes Chrome report "ResizeObserver loop completed with undelivered notifications" now and then as it loads. Its loupe loads lazily, so it could mount while a trial's pane was being measured, and the lab body and lens layer it started watching then were skipped. A surface tile and the loupe's lab body are now watched from the next task on.

<!-- entry: fix -->
