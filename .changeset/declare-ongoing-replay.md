---
"@weasel-js/routing": major
---

Opening a form-backed ongoing action preserves history coalescing when the action cannot replay.

Add `replays: true` to an ongoing invoker that returns handles with `replay` to keep those edits adjustable in Last Operation.

<!-- entry: breaking fix -->
