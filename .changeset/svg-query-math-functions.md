---
"@weasel-js/svg": patch
---

`@media` and `@container` conditions in an imported SVG take every CSS math function, such as `round()`. A length divided by a length is a number in them.

<!-- entry: fix -->
