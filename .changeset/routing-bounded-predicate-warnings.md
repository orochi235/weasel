---
'@weasel-js/routing': patch
---

The dev warnings for an action's `enabled`, `active`, or settings read that throws or runs slow remember a bounded number of action ids, so a session that keeps minting action ids no longer grows them without end.

<!-- entry: fix -->
