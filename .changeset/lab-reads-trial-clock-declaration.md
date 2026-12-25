---
'@weasel-js/labkit': patch
---

A presentation and a snapshot save read the clock a trial declares under its resolved config, so an instrument whose `clock` reads an auto setting is neither waited on for a clock it never makes nor saved with its automatic duration as an override.

<!-- entry: fix -->
