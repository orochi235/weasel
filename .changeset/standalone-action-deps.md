---
"@weasel-js/routing": minor
"@weasel-js/ui": patch
---

Standalone action providers diagnose undeclared dependency reads in development. Hosts can build the same dependency bag without a registry by passing null to `createActionDeps`.

<!-- entry: fix api -->
