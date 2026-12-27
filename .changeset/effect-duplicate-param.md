---
"@weasel-js/diagram": minor
---

`checkPipeline` reports two params of a stage that share a key as `duplicate-param`, and a run reads the first of them.

The key is a param's `id`, or its `label` when it has none, and the problem's new `param` field names it. Give each
param an `id` of its own to have a run read both.

<!-- entry: fix api behavior -->
