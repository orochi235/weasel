---
'@weasel-js/path-tools': patch
---

The path-effect actions' param types name only the settings each one acts on: `editPathEffect` no longer offers `hideSources`, and no action offers `foundHidden`.

Both were accepted and ignored: an edit leaves its sources' visibility as it is, and `foundHidden` is recorded by the action that makes an effect.

<!-- entry: fix -->
