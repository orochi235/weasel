---
'@weasel-js/prefs': patch
---

`createWeightAxes`' `from` leaves out a selector whose every option is 0, so a scoped pref read under the result keeps that selector's own option.

<!-- entry: fix -->
