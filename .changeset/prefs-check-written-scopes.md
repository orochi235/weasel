---
'@weasel-js/prefs': patch
---

`checkPrefScopes` reports a split default, auto value, or proposed value that meets one selector twice on a branch.

It also reports an auto or proposed value split by a selector the pref's `scopes` do not name, as it did for `defaultScope`. A store warns of each when it opens.

<!-- entry: fix -->
