---
'@weasel-js/prefs': major
---

`PrefsStore.hold(values)` keeps every preference in memory, with `values` set over them, until its release runs.

Reads see the held values and nothing written meanwhile reaches storage; the release puts every leaf back as storage
holds it and tells subscribers of each that reads differently. An object standing in for a `PrefsStore` has to
answer it too:

```ts
const release = prefs.hold({ 'view.snapping': false });
// …input that may toggle preferences…
release();
```

<!-- entry: breaking api new -->
