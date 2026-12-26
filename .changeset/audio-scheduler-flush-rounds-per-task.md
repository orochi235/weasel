---
'@weasel-js/audio': patch
---

Scheduler callbacks that rebook after an `await` can no longer hold the thread in an endless run of microtasks

At most two end-of-task rounds run between timer passes, however the bookings were made, so a third separate booking inside one interval now waits for a zero-delay pass rather than the end of its own task.

<!-- entry: fix behavior -->
