---
'@weasel-js/routing': minor
---

An ongoing action can watch its drag's trail as the dispatcher records it, from the press on, through `OngoingInvoker.watch`

`watch(ctx)` is opened at a pointer drag's press, before a drag threshold starts the action, and at a hand-off for the taker, with the passing action's watch as `ctx.drag.watch`. What it returns hears `sampled(trail)` for every sample the dispatcher adds, the release's included, whether or not the handle has an `onMove`, and reaches `start` and every callback as `ctx.drag.watch`.

<!-- entry: api -->
