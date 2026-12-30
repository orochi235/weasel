---
"@weasel-js/core": major
"@weasel-js/editing": major
"@weasel-js/routing": major
---

Extending a canvas selection past hidden or locked nodes keeps the original range anchor.

Custom `SelectionApi.applyClick` implementations that are used with a canvas must apply the optional fourth argument to the proposed ids before publishing them and recording the range anchor.

<!-- entry: breaking api fix -->
