---
'@weasel-js/geom': patch
---

`stationsAlongPath` and `repeatAlongPath` place at most 100,000 copies (`MAX_COPIES`), with a warning, where a very fine spacing threw `Invalid array length`. A `spacing` of `Infinity` places one copy on an open path and none round a closed one, and an even spread of copies wider than an open path stacks them at its middle rather than laying them in reverse.

<!-- entry: fix -->
