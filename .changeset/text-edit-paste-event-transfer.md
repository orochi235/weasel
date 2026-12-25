---
"@weasel-js/text-dom": patch
---

A paste or drop into a text edit goes through its styled-run rules even in a browser whose input event carries no data, reading what the paste or drop event held.

<!-- entry: fix -->
