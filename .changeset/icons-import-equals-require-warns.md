---
"@weasel-js/icons-plugin": patch
---

`import gen = require('./icons.gen')` warns that its calls are not rewritten, as `const gen = require(…)` does.

<!-- entry: fix -->
