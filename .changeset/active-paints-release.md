---
"@weasel-js/editing": minor
---

Active paint providers unsubscribe from saved-paint tracking when released.

Call `release()` on a standalone active paint store when its owner stops using it. Call `connect()` to resume tracking external paint edits.

<!-- entry: fix api -->
