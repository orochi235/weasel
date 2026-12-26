---
'@weasel-js/theme': major
---

A theme prefs schema opens over a token whose name starts with `-`, starts with a group of digits, or is all digits

Such a token's group is keyed `<group>-tokens` (an unnamed one is labeled Ungrouped), and an all-digit name is keyed `~<name>`; `themeTokenOf` reads the token's name back from the path.

<!-- entry: fix -->
