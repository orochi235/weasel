---
"@weasel-js/diagram": patch
---

Unmounting one of two diagrams no longer stops the other repainting when an outline is registered or removed.

Each `onOutlinesChange` unsubscriber ends only its own subscription.

<!-- entry: fix -->
