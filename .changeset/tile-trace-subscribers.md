---
"@weasel-js/ui": patch
---

A `TileTrace` subscriber hears each traced key once even when another subscriber moves the trace and back, and is not called after it unsubscribes mid-notification.

A subscriber that throws is now logged rather than thrown into the hover or focus that claimed the key.

<!-- entry: fix -->
