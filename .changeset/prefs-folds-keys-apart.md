---
'@weasel-js/prefs': patch
---

Two schema editors whose draft key and asset ids run into each other, as `workspace` with an asset `dialog:folds` beside a lone schema under `workspace:folds:dialog`, keep their folded rows apart. Rows folded in an asset-set editor before this release open unfolded once.

<!-- entry: fix -->
