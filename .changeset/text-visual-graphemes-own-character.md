---
'@weasel-js/text': patch
---

`visualGraphemes` places and mirrors a grapheme by its own character, not a direction mark it carries, so `AB` followed by a right-to-left mark in a right-to-left label reads `AB`, and a bracket followed by a left-to-right mark still mirrors.

<!-- entry: fix visual -->
