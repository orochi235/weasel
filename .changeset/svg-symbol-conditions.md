---
'@weasel-js/svg': patch
---

`parseSvg` leaves out a `<symbol>` drawn by `<use>` whose `systemLanguage` or `requiredExtensions` fails, as it does any other element.

<!-- entry: fix visual -->
