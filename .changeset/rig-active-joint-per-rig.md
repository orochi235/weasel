---
'@weasel-js/rig': minor
---

The bone and weight tools no longer act on another rig's joint that shares the name of the joint picked on the first.

`RigEditState.setActive(joint, rig?)` takes the rig node the joint was picked on, and `activeRig()` answers it. A joint set with no rig is taken as active on whichever rig the tools act on, as before.

<!-- entry: fix api -->
