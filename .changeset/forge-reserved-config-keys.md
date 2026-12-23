---
"@weasel-js/forge": major
---

A native story's `config` may not declare a top-level `$globals` or `$playhead`: the types refuse one, and loading the file throws an error naming the story and the key.

forge keeps both names in a trial's config for itself and strips them before `render`, so the story read `undefined` where its type promised a value. Rename the control, or nest it in an `f.group`.

<!-- entry: breaking -->
