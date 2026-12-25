---
'@weasel-js/labkit': patch
---

The lab's zoom chrome moves an `<Orbit>`'s distance and nothing else, so a zoom step never tilts a view whose pitch its limits have since narrowed past.

<!-- entry: fix -->
