---
'@weasel-js/labkit': patch
---

When another tab resets a trial or loads a snapshot over it, this tab's instrument history for the trial is cleared too, so Undo cannot step back past that tab's reset.

<!-- entry: fix -->
