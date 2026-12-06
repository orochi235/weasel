---
'@weasel-js/prefs': minor
---

`DocumentCodec.afterTaken` is handed an optional fourth argument, `editedOn`: the baseline the value was edited on, whose code it holds. `schemaCodec` and the asset set codecs read code back by it; a codec of your own may ignore it.

<!-- entry: api -->
