---
'@weasel-js/routing': patch
---

Route conflicts are checked in development once a burst of action registrations ends, such as a canvas remounting, rather than at each registration in it.

<!-- entry: rank=-5 fix -->
