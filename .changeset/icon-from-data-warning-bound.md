---
'@weasel-js/ui': patch
---

The development warning for an icon read from data that is not qualified remembers only the last 256 values it warned of, so loading many invalid ones no longer grows memory for the session.

<!-- entry: fix -->
