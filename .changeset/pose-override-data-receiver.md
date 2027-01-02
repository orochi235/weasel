---
"@weasel-js/core": major
---

Pose override data callbacks must accept being called without a receiver.

If your callback accesses a receiver, wrap the call in an arrow function that closes over the object.

<!-- entry: rank=1 breaking fix -->
