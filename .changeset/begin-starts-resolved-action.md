---
'@weasel-js/routing': patch
---

`ActionsRegistry.begin` from a nested scope starts the action that scope resolves, even when the dispatcher it uses belongs to an outer scope; `Dispatcher.beginUiOngoing` takes the descriptor to start as an optional fourth argument.

<!-- entry: fix api -->
