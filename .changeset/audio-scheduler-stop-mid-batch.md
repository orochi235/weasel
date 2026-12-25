---
"@weasel-js/audio": patch
---

Disposing the engine, or stopping its scheduler, from inside a scheduled callback keeps the callbacks due alongside it from firing.

A stop leaves them queued for the next start; a clear or an engine dispose drops them. A timer adapter whose handle is `null` is stopped as reliably as any other.

<!-- entry: fix -->
