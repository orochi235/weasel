---
'@weasel-js/svg': patch
---

An imported stylesheet keeps `<!--`, `-->`, `<![CDATA[`, and `]]>` inside a quoted string, so an attribute selector matches that text.

<!-- entry: fix -->
