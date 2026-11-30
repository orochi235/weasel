---
'@weasel-js/icons-plugin': patch
---

A build that names an icon ref with more than one colon, such as `a:b:c`, fails saying the ref is malformed rather than that no package provides its namespace.

<!-- entry: fix -->
