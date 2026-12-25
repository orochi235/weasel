---
'@weasel-js/labkit': patch
---

In `sectionTree`'s rail, a bound whose dependency is hidden, fails its `showIf`, or has no leaf reads it from the config, as the panel does.

<!-- entry: fix -->
