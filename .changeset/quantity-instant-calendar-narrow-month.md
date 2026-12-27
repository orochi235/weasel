---
'@weasel-js/quantity': patch
---

Localized instant text in a non-Gregorian calendar is `NaN` where a narrow month or weekday leaves more than one date.

In a Buddhist calendar `M 15, 2569` is March or May, and is refused as the Gregorian `M 15, 2026` is.

<!-- entry: fix -->
