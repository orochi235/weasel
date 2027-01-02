---
"@weasel-js/editing": minor
"@weasel-js/diagram": patch
---

Delete stays disabled when a locked part prevents editing the sequence.

Custom removal handlers can use the `canCommit` option on `createDeleteAction` and `createClipboardCutAction` to give both actions the same eligibility check.

<!-- entry: api fix -->
