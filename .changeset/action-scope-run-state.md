---
"@weasel-js/routing": minor
"@weasel-js/ui": patch
---

Ongoing action settings are unavailable until their action's scope has a dispatcher. The additive `ActionScope.runState` method lets action surfaces ask the scope whether an action can run with a given set of parameters.

<!-- entry: fix api -->
