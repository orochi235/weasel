---
'@weasel-js/theme': patch
---

`parseTokenValue` keeps a cubic bezier with a blank part as text

A `cubicBezier` value with an empty part, such as `0.32, 0, 0.67, ` or `cubic-bezier(,,,)`, used to come back as four numbers with each blank read as `0`, so a field showing the parsed value filled in an easing the user was still typing. It now comes back as the text, like any other value that does not parse.

<!-- entry: fix -->
