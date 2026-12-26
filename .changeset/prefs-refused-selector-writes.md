---
'@weasel-js/prefs': patch
---

Setting a pref whose `scopes` name a selector the store refuses keeps the value set, split by the selectors it does accept.

`set` given a whole split value by a selector the schema does not have, or by one twice, warns and leaves the pref as it was.

<!-- entry: fix -->
