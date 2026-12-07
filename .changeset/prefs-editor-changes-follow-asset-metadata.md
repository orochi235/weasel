---
'@weasel-js/prefs-editor': patch
---

`AssetEditor`'s Changes pane and Submit follow an asset's new label or lock even when its root is unchanged, so `sends` is asked about the asset as it is now.

<!-- entry: fix -->
