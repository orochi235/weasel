---
"@weasel-js/ui": patch
---

A held `InlineRange` calls none of the caller's handlers but its focus and hover ones, capture phase included. That covers disabled for a reason and read-only alike, and press, touch, input, key, and context-menu handlers.

<!-- entry: fix -->
