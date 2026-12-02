---
'@weasel-js/theme': patch
---

In `tokens.css`, an element stamping only some axes, such as `data-wzl-density`, keeps the value an ancestor stamped on the others instead of resetting the tokens that vary on them to their defaults.

The stylesheet gains a `--wzl\.<axis>\=<value>` property per axis value and a `--wzl\.theme\=<name>` per theme, which it uses to read what ancestors stamped.

<!-- entry: fix behavior -->
