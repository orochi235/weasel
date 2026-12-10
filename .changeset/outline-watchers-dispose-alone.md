---
"@weasel-js/diagram": patch
---

Unmounting one of two diagrams no longer stops the other repainting its nodes when an outline is registered or removed; each `onOutlinesChange` unsubscriber ends only its own subscription.

<!-- entry: fix -->
