---
'@weasel-js/animator': patch
---

An animation whose `onCancel` calls `cancelAll`, or that an `end` listener cancels as it finishes, no longer leaves the animator miscounting what runs, which froze later animations after their first frame.

<!-- entry: rank=-5 fix -->
