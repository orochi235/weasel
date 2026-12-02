---
'@weasel-js/theme': patch
---

In `tokens.css`, an element stamping only some axes keeps the values its ancestors stamped on the rest.

The stylesheet gains a `--wzl\.<axis>\=<value>` property per axis value and a `--wzl\.theme\=<name>` per theme, which it uses to read what ancestors stamped.

<!-- entry: fix behavior -->
