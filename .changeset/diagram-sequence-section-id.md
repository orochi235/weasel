---
"@weasel-js/diagram": major
"@weasel-js/diagram-formats": patch
---

Sequence fragment sections keep their labels and insertion points as branches change.

This is a breaking type change. Give each `SeqSection` a stable string `id` that is unique within its fragment. Fragment text targets use this ID in `section`. Saved sections without IDs receive them when read.

<!-- entry: breaking data fix -->
