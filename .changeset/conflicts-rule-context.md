---
'@weasel-js/routing': minor
---

Route conflict checks can model a dispatcher with no rule context, where registration order decides between gated and ungated bindings

`ToolScopes.ruleContext`, and the `ruleContext` option of `useContributions` and `useTools`, default to `true`. Pass
`false` where the dispatcher has no `getRuleCtx`: the check then reads no `eligible` rule and no capability, and
reports two bindings on one input as a tie whatever rules they carry.

<!-- entry: fix api -->
