---
'@weasel-js/cursor': major
---

Cursor sink style adapters must pair the CSS priority reader and writer.

If your adapter supplies only one of `getPropertyPriority` or `setProperty`, supply both to preserve inline CSS priority, or omit both for a cursor-only adapter.

<!-- entry: breaking fix api -->
