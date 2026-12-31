---
'@weasel-js/core': major
'@weasel-js/editing': patch
---

Behavior contexts expose action-owned input and pose maps as read-only.

Keep working data in `scratch`, and return pose and snap changes through the behavior result. An insert’s `onStart` can still assign its start point. Move and clone behaviors can use `end.withdrawSnap` to withdraw an invalid target on release.

<!-- entry: breaking fix -->
