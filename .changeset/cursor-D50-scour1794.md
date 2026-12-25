---
'@weasel-js/cursor': major
---

A cursor fallback holding only nonbreaking or other non-CSS spaces throws a `RangeError`, as CSS reads them as an identifier that is no cursor keyword.

Only CSS whitespace (space, tab, newline, carriage return, form feed) and comments count as blank and bake as `default`. Strip other spaces from a pasted fallback, or leave the option out.

<!-- entry: breaking fix -->
