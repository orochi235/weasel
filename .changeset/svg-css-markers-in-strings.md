---
'@weasel-js/svg': patch
---

An imported stylesheet keeps `<!--`, `-->`, `<![CDATA[`, and `]]>` inside a quoted string, so an attribute selector matching that text selects its element.

<!-- entry: fix -->
